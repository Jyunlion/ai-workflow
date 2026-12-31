import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';

const CLAUDE_PROJECTS = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
const CODEX_ROOT = process.env.CODEX_HOME || join(homedir(), '.codex');
const IMAGE_CHARS = 6000;
const DENIED = /^(The user doesn't want to|Permission (for|to) .* denied|.*requires approval)/i;

export const logFolders = [CLAUDE_PROJECTS, join(CODEX_ROOT, 'sessions'), join(CODEX_ROOT, 'archived_sessions')];

const listJsonl = (folder) => {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return listJsonl(path);
    return entry.name.endsWith('.jsonl') ? [path] : [];
  });
};

const isSubagentFile = (path) => /[\\/]subagents[\\/]/.test(path);

const parseJson = (text, fallback) => {
  try { return JSON.parse(text); } catch { return fallback; }
};

const readJsonFile = (path) => (existsSync(path) ? parseJson(readFileSync(path, 'utf8'), {}) : {});

async function* records(path) {
  const lines = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity });
  for await (const line of lines) {
    const record = line ? parseJson(line, null) : null;
    if (record && typeof record === 'object') yield record;
  }
}

const sizeOf = (content) => {
  if (typeof content === 'string') return content.length;
  if (!Array.isArray(content)) return content ? JSON.stringify(content).length : 0;
  return content.reduce((sum, part) => {
    if (part?.type === 'image' || part?.type === 'input_image') return sum + IMAGE_CHARS;
    return sum + (typeof part?.text === 'string' ? part.text.length : JSON.stringify(part ?? '').length);
  }, 0);
};

const textOf = (content) => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((part) => part?.text ?? '').join('\n');
};

const claudeUsage = (usage = {}) => {
  const written = usage.cache_creation_input_tokens ?? 0;
  const longWrite = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  return {
    input: usage.input_tokens ?? 0,
    writeShort: Math.max(0, written - longWrite),
    writeLong: longWrite,
    read: usage.cache_read_input_tokens ?? 0,
    output: usage.output_tokens ?? 0,
  };
};

const claudeEvents = (record) => {
  const place = { time: Date.parse(record.timestamp), folder: record.cwd, branch: record.gitBranch };
  if (record.type === 'system' && record.subtype === 'compact_boundary') return [{ ...place, kind: 'compaction' }];
  const content = record.message?.content;
  if (record.type === 'assistant' && record.message) {
    const id = record.message.id ?? record.uuid;
    const calls = (Array.isArray(content) ? content : []).filter((part) => part?.type === 'tool_use');
    return [
      { ...place, kind: 'request', id, model: record.message.model, usage: claudeUsage(record.message.usage) },
      ...calls.map((part) => ({ ...place, kind: 'call', id: part.id, request: id, name: part.name, input: part.input ?? {} })),
    ];
  }
  if (record.type !== 'user') return [];
  const results = (Array.isArray(content) ? content : []).filter((part) => part?.type === 'tool_result');
  if (results.length) {
    return results.map((part) => ({
      ...place,
      kind: 'result',
      id: part.tool_use_id,
      chars: sizeOf(part.content),
      failed: part.is_error === true,
      denied: part.is_error === true && DENIED.test(textOf(part.content)),
    }));
  }
  if (record.isMeta || record.isCompactSummary) return [];
  const command = textOf(content).match(/<command-name>\/?([\w:-]+)<\/command-name>/)?.[1];
  return [{ ...place, kind: 'prompt', command }];
};

async function readClaude(path) {
  const events = [];
  let recordedCost = 0;
  for await (const record of records(path)) {
    events.push(...claudeEvents(record));
    if (record.type === 'cost-state') recordedCost = Math.max(recordedCost, record.totalCostUSD ?? 0);
  }
  const meta = isSubagentFile(path) ? readJsonFile(path.replace(/\.jsonl$/, '.meta.json')) : {};
  return {
    tool: 'claude',
    id: basename(path, '.jsonl'),
    isSubagent: isSubagentFile(path),
    parentCall: meta.toolUseId,
    task: meta.description,
    role: meta.agentType,
    recordedCost,
    events,
  };
}

const codexUsage = (total, previous) => {
  const grown = (key) => Math.max(0, (total[key] ?? 0) - (previous[key] ?? 0));
  const read = grown('cached_input_tokens');
  return { input: Math.max(0, grown('input_tokens') - read), writeShort: 0, writeLong: 0, read, output: grown('output_tokens') };
};

const codexFailed = (output) => {
  const parsed = typeof output === 'string' ? parseJson(output, null) : output;
  const exitCode = parsed?.metadata?.exit_code ?? parsed?.exit_code ?? String(output).match(/exited with code (\d+)/)?.[1];
  return exitCode !== undefined && Number(exitCode) !== 0;
};

async function readCodex(path) {
  const events = [];
  let sessionId;
  let parentThread;
  let folder;
  let branch;
  let model;
  let total = {};
  let requestNumber = 0;
  const currentRequest = () => `${path}#${requestNumber}`;
  for await (const record of records(path)) {
    const payload = record.payload ?? {};
    const place = { time: Date.parse(record.timestamp), folder, branch };
    if (record.type === 'session_meta' && !sessionId) {
      sessionId = payload.id;
      parentThread = payload.source?.subagent?.thread_spawn?.parent_thread_id;
      folder = payload.cwd;
      branch = payload.git?.branch;
    } else if (record.type === 'turn_context') {
      folder = payload.cwd ?? folder;
      model = payload.model ?? model;
    } else if (record.type === 'compacted') {
      events.push({ ...place, kind: 'compaction' });
    } else if (record.type === 'event_msg' && payload.type === 'user_message') {
      events.push({ ...place, kind: 'prompt' });
    } else if (record.type === 'event_msg' && payload.type === 'token_count' && payload.info?.total_token_usage) {
      const next = payload.info.total_token_usage;
      const usage = codexUsage(next, total);
      if (usage.input + usage.read + usage.output > 0) {
        events.push({ ...place, kind: 'request', id: currentRequest(), model, usage });
        requestNumber += 1;
      }
      total = next;
    } else if (record.type === 'response_item' && /^(function|custom_tool)_call$/.test(payload.type)) {
      const input = parseJson(payload.arguments ?? '', { text: payload.input ?? payload.arguments ?? '' });
      events.push({ ...place, kind: 'call', id: payload.call_id, request: currentRequest(), name: payload.name, input });
    } else if (record.type === 'response_item' && /^(function|custom_tool)_call_output$/.test(payload.type)) {
      const failed = codexFailed(payload.output);
      events.push({ ...place, kind: 'result', id: payload.call_id, chars: sizeOf(payload.output), failed, denied: false });
    }
  }
  return { tool: 'codex', id: sessionId ?? basename(path, '.jsonl'), isSubagent: Boolean(parentThread), events };
}

export async function* transcripts(since) {
  const recent = (path) => statSync(path).mtimeMs >= since;
  const claude = listJsonl(CLAUDE_PROJECTS).filter(recent).sort((a, b) => isSubagentFile(a) - isSubagentFile(b));
  for (const path of claude) yield readClaude(path);
  for (const path of logFolders.slice(1).flatMap(listJsonl).filter(recent)) yield readCodex(path);
}
