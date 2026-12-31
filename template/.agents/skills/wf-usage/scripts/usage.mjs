#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import { logFolders, transcripts } from './logs.mjs';

const usage = `Usage: node usage.mjs [options]

Measures how AI coding sessions worked in one project, from the local logs of
Claude Code and Codex. Reads only. Prints no prompts, replies or full commands.

  --project <dir>   project to measure (default: current directory)
  --days <n>        how far back to look (default: 30)
  --also <dir>      also count this folder, e.g. a removed worktree; repeatable
  --out <dir>       also write report.json there
  --help            show this text`;

const options = { project: process.cwd(), days: 30, also: [], out: null };
const args = process.argv.slice(2);
while (args.length) {
  const arg = args.shift();
  if (arg === '--help') { console.log(usage); process.exit(0); }
  const name = arg.replace(/^--/, '');
  if (!arg.startsWith('--') || !(name in options) || !args.length) { console.error(`Bad option: ${arg}\n\n${usage}`); process.exit(2); }
  if (name === 'also') options.also.push(args.shift());
  else options[name] = name === 'days' ? Number(args.shift()) : args.shift();
}
if (!(options.days > 0)) { console.error(`--days needs a positive number\n\n${usage}`); process.exit(2); }

const CHARS_PER_TOKEN = 4;
const WEIGHTS = { input: 1, writeShort: 1.25, writeLong: 2, read: 0.05, output: 5 };
const MINUTE = 60000;
const LONG_WAIT = MINUTE;
const AGENT_PAUSE = 10 * MINUTE;
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob']);
const AGENT_TOOLS = new Set(['Agent', 'Task', 'spawn_agent']);
const SHELL_TOOLS = new Set(['Bash', 'shell', 'shell_command', 'exec_command']);
const PROGRAMS_WITH_SUBCOMMANDS = new Set(['git', 'gh', 'npm', 'pnpm', 'yarn', 'bun', 'npx', 'cargo', 'go', 'docker', 'dotnet', 'uv', 'make', 'flutter']);
const POLLING = /\bsleep\s+\d|\brun watch\b|--watch\b/;

const run = (command, commandArgs, cwd) => {
  try { return execFileSync(command, commandArgs, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; }
};
const realPath = (path) => (existsSync(path) ? realpathSync(path) : resolve(path));

const given = realPath(options.project);
const root = realPath(run('git', ['rev-parse', '--show-toplevel'], given).trim() || given);
const worktrees = run('git', ['worktree', 'list', '--porcelain'], root).split('\n')
  .filter((line) => line.startsWith('worktree ')).map((line) => realPath(line.slice(9)));
const projectFolders = [...new Set([root, ...worktrees, ...options.also.map(realPath)])];
const inProject = (folder) => Boolean(folder) && projectFolders.some((base) => folder === base || folder.startsWith(base + sep));
const since = Date.now() - options.days * 24 * 60 * MINUTE;

const commandText = (input) => {
  const command = input.command ?? input.cmd ?? '';
  return Array.isArray(command) ? command.at(-1) ?? '' : String(command);
};
const commandGroup = (command) => {
  const bare = command
    .replace(/<<-?\s*(["']?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3')
    .replace(/"(\\.|[^"\\])*"|'[^']*'/g, 'QUOTED');
  const parts = bare.split(/&&|\|\||;|\n|\|/).map((part) => part.trim().replace(/^(\w+=\S*\s+)+/, '').replace(/^timeout\s+\S+\s+/, ''));
  if (parts.some((part) => /^(for|while|until)\s/.test(part))) return 'loop';
  const first = parts.find((part) => /^[a-zA-Z.~/][\w./~-]*(\s|$)/.test(part) && !/^(cd|set|export|mkdir|echo|if|then|else|fi|QUOTED)\b/.test(part));
  if (!first) return 'other';
  const [program, subcommand = ''] = first.split(/\s+/);
  const name = basename(program);
  return PROGRAMS_WITH_SUBCOMMANDS.has(name) && /^[a-z][a-z:-]{0,24}$/.test(subcommand) ? `${name} ${subcommand}` : name;
};
const groupOf = (call) => (SHELL_TOOLS.has(call.name) ? `${call.name}(${commandGroup(commandText(call.input))})` : call.name);
const skillFromPath = (path) => String(path).match(/skills[\\/]([\w.-]+)[\\/]SKILL\.md$/)?.[1];
const skillOf = (call) => {
  if (call.name === 'Skill') return call.input.skill;
  if (call.name === 'Read') return skillFromPath(call.input.file_path);
  if (!SHELL_TOOLS.has(call.name)) return undefined;
  const opened = commandText(call.input).trim().match(/^(?:cat|head|less|sed -n\s+\S+)\s+["']?([^\s"'|<>;&]+SKILL\.md)["']?$/)?.[1];
  return opened && skillFromPath(opened);
};
const shortPath = (path) => {
  const base = projectFolders.find((folder) => String(path).startsWith(folder + sep));
  return base ? String(path).slice(base.length + 1) : `(outside)/${basename(String(path))}`;
};

const emptyTokens = () => ({ input: 0, writeShort: 0, writeLong: 0, read: 0, output: 0 });
const addTokens = (into, from) => { for (const key of Object.keys(into)) into[key] += from[key]; return into; };
const weigh = (tokens) => Object.entries(WEIGHTS).reduce((sum, [key, weight]) => sum + tokens[key] * weight, 0);
const promptSize = (tokens) => tokens.input + tokens.writeShort + tokens.writeLong + tokens.read;
const entry = (map, key, create) => { if (!map.has(key)) map.set(key, create()); return map.get(key); };
const increase = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

const totals = { sessions: 0, subagents: 0, requests: 0, tokens: emptyTokens(), mainWeight: 0, subagentWeight: 0, compactions: 0, recordedCost: 0 };
const byModel = new Map();
const byBranch = new Map();
const byDay = new Map();
const tools = new Map();
const skills = new Map();
const otherFolders = new Map();
const largest = [];
const repeats = [];
const failureRuns = [];
const longWaits = new Map();
const polling = { calls: 0, minutes: 0 };
const sessions = [];
const subagents = [];
const agentBusy = [];
const contextStarts = [];
const contextPeaks = [];
const time = { model: 0, tools: 0, waitingForOwner: 0 };
const parallel = { requestsWithCalls: 0, requestsWithSeveral: 0, agentLaunches: 0, agentsLaunchedTogether: 0, readsOneByOne: 0 };
const seenRequests = new Set();
const seenCalls = new Set();
const callScope = new Map();

const mergeRequests = (events) => {
  const requests = new Map();
  return events.filter((event) => {
    if (event.kind !== 'request') return true;
    const known = requests.get(event.id);
    if (!known) { requests.set(event.id, event); return true; }
    for (const key of Object.keys(known.usage)) known.usage[key] = Math.max(known.usage[key], event.usage[key]);
    return false;
  });
};

const busyIntervals = (events) => {
  const intervals = [];
  for (const { time: at } of events) {
    const last = intervals.at(-1);
    if (last && at - last[1] <= AGENT_PAUSE) last[1] = Math.max(last[1], at);
    else intervals.push([at, at]);
  }
  return intervals;
};

const measureTime = (events, countsFor) => {
  events.forEach((event, index) => {
    const gap = index ? event.time - events[index - 1].time : 0;
    if (gap <= 0 || !countsFor(event)) return;
    if (event.kind === 'result') time.tools += gap;
    else if (event.kind === 'prompt') time.waitingForOwner += gap;
    else time.model += gap;
  });
};

const noteRepeats = (counts, transcriptId) => {
  for (const [, item] of counts) if (item.count >= 3) repeats.push({ transcript: transcriptId.slice(0, 14), ...item });
};

const measure = (transcript) => {
  const all = mergeRequests(transcript.events.filter((event) => event.time >= since));
  const startedFromProject = callScope.get(transcript.parentCall) === true;
  const countsFor = (event) => startedFromProject || inProject(event.folder);
  for (const event of all) if (event.kind === 'call') callScope.set(event.id, countsFor(event));
  if (!all.some((event) => event.kind === 'request' && countsFor(event) && !seenRequests.has(event.id))) return;

  const own = { tokens: emptyTokens(), requests: 0, calls: 0, branches: new Set() };
  const calls = new Map();
  const callsPerRequest = new Map();
  let carried = [];
  let requestsSoFar = 0;
  let seenThings = new Map();
  let failures = { group: null, count: 0 };
  let singleReads = 0;
  let peak = 0;
  const firstRequest = transcript.events.find((event) => event.kind === 'request' && promptSize(event.usage) > 0)?.id;

  const settle = () => {
    for (const { tool, tokens, at } of carried) tool.resentTokens += tokens * Math.max(0, requestsSoFar - at);
    carried = [];
    noteRepeats(seenThings, transcript.id);
    seenThings = new Map();
  };
  const closeFailures = () => {
    if (failures.count >= 3) failureRuns.push({ transcript: transcript.id.slice(0, 14), tool: failures.group, times: failures.count });
  };

  for (const event of all) {
    if (event.kind === 'request') requestsSoFar += 1;
    if (event.kind === 'compaction') { settle(); if (countsFor(event)) totals.compactions += 1; continue; }
    if (event.folder && !countsFor(event)) { if (event.kind === 'request') increase(otherFolders, event.folder); continue; }

    if (event.kind === 'request' && !seenRequests.has(event.id)) {
      seenRequests.add(event.id);
      const weight = weigh(event.usage);
      addTokens(own.tokens, event.usage);
      addTokens(totals.tokens, event.usage);
      own.requests += 1;
      totals.requests += 1;
      totals[transcript.isSubagent ? 'subagentWeight' : 'mainWeight'] += weight;
      addTokens(entry(byModel, event.model ?? 'unknown', emptyTokens), event.usage);
      increase(byDay, new Date(event.time).toISOString().slice(0, 10), weight);
      if (event.branch && event.branch !== 'HEAD') { increase(byBranch, event.branch, weight); own.branches.add(event.branch); }
      const size = promptSize(event.usage);
      if (event.id === firstRequest && !transcript.isSubagent) contextStarts.push(size);
      peak = Math.max(peak, size);
    } else if (event.kind === 'call' && !seenCalls.has(event.id)) {
      seenCalls.add(event.id);
      const group = groupOf(event);
      const tool = entry(tools, group, () => ({ calls: 0, failed: 0, denied: 0, inputTokens: 0, outputTokens: 0, resentTokens: 0, minutes: 0 }));
      const inputTokens = Math.round(JSON.stringify(event.input).length / CHARS_PER_TOKEN);
      tool.calls += 1;
      tool.inputTokens += inputTokens;
      carried.push({ tool, tokens: inputTokens, at: requestsSoFar });
      calls.set(event.id, { event, group, tool });
      own.calls += 1;
      const sameRequest = entry(callsPerRequest, event.request, () => []);
      sameRequest.push(event.name);
      const skill = skillOf(event);
      if (skill) increase(skills, skill);
      const isRead = event.name === 'Read';
      const command = SHELL_TOOLS.has(event.name) ? commandText(event.input) : '';
      if (isRead || command) {
        const key = isRead ? `read:${JSON.stringify(event.input)}` : `run:${command}`;
        entry(seenThings, key, () => ({ what: isRead ? shortPath(event.input.file_path) : group, count: 0 })).count += 1;
      }
    } else if (event.kind === 'result' && calls.has(event.id)) {
      const { event: call, group, tool } = calls.get(event.id);
      calls.delete(event.id);
      const outputTokens = Math.round(event.chars / CHARS_PER_TOKEN);
      const duration = Math.max(0, event.time - call.time);
      tool.outputTokens += outputTokens;
      tool.minutes += duration / MINUTE;
      if (event.denied) tool.denied += 1;
      else if (event.failed) tool.failed += 1;
      carried.push({ tool, tokens: outputTokens, at: requestsSoFar });
      largest.push({ tool: group, tokens: outputTokens, file: call.name === 'Read' ? shortPath(call.input.file_path) : undefined, at: new Date(event.time).toISOString().slice(0, 16) });
      if (duration >= LONG_WAIT) {
        const wait = entry(longWaits, group, () => ({ calls: 0, minutes: 0 }));
        wait.calls += 1;
        wait.minutes += duration / MINUTE;
      }
      if (SHELL_TOOLS.has(call.name) && POLLING.test(commandText(call.input))) { polling.calls += 1; polling.minutes += duration / MINUTE; }
      if (event.failed && failures.group === group) failures.count += 1;
      else { closeFailures(); failures = { group: event.failed ? group : null, count: event.failed ? 1 : 0 }; }
    } else if (event.kind === 'prompt' && event.command) {
      increase(skills, event.command);
    }
  }
  settle();
  closeFailures();

  for (const names of callsPerRequest.values()) {
    parallel.requestsWithCalls += 1;
    if (names.length > 1) parallel.requestsWithSeveral += 1;
    const launches = names.filter((name) => AGENT_TOOLS.has(name)).length;
    parallel.agentLaunches += launches;
    if (launches > 1) parallel.agentsLaunchedTogether += launches;
    if (names.length === 1 && READ_TOOLS.has(names[0])) singleReads += 1;
    else { if (singleReads >= 3) parallel.readsOneByOne += singleReads; singleReads = 0; }
  }
  if (singleReads >= 3) parallel.readsOneByOne += singleReads;

  const row = {
    id: transcript.id.slice(0, 14),
    tool: transcript.tool,
    start: new Date(all[0].time).toISOString().slice(0, 16),
    branches: [...own.branches].slice(0, 4),
    requests: own.requests,
    calls: own.calls,
    peakContext: peak,
    weight: Math.round(weigh(own.tokens)),
  };
  if (transcript.isSubagent) {
    const intervals = busyIntervals(all);
    agentBusy.push(...intervals);
    totals.subagents += 1;
    subagents.push({ ...row, task: transcript.task, role: transcript.role, minutes: minutes(intervals.reduce((sum, [from, to]) => sum + to - from, 0)) });
  } else {
    totals.sessions += 1;
    totals.recordedCost += transcript.recordedCost ?? 0;
    contextPeaks.push(peak);
    sessions.push(row);
    measureTime(all, countsFor);
  }
};

const minutes = (milliseconds) => Math.round(milliseconds / MINUTE * 10) / 10;
const share = (part, whole) => (whole ? `${Math.round(part / whole * 100)}%` : '-');
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

const agentOverlap = () => {
  const edges = agentBusy.flatMap(([from, to]) => [[from, 1], [to, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let active = 0;
  let most = 0;
  let busy = 0;
  let together = 0;
  edges.forEach(([at, change], index) => {
    const span = index ? at - edges[index - 1][0] : 0;
    if (active > 0) busy += span;
    if (active > 1) together += span;
    active += change;
    most = Math.max(most, active);
  });
  return { mostAtOnce: most, minutesWithAny: minutes(busy), minutesWithSeveral: minutes(together) };
};

const installedSkills = () => [...new Set(['.agents/skills', '.claude/skills'].flatMap((folder) => {
  const path = join(root, folder);
  return existsSync(path) ? readdirSync(path).filter((name) => existsSync(join(path, name, 'SKILL.md'))) : [];
}))].sort();

for await (const transcript of transcripts(since)) measure(transcript);

if (!totals.requests) {
  console.error(`No sessions found for ${projectFolders.join(', ')} in the last ${options.days} days.\nLooked in: ${logFolders.join(', ')}`);
  process.exit(3);
}

const ranked = (map, value) => [...map].sort((a, b) => value(b[1]) - value(a[1]));
const totalWeight = weigh(totals.tokens);
const toolRows = [...tools].map(([name, tool]) => ({
  name,
  ...tool,
  minutes: Math.round(tool.minutes * 10) / 10,
  weight: Math.round(tool.inputTokens * WEIGHTS.output + tool.outputTokens * WEIGHTS.writeShort + tool.resentTokens * WEIGHTS.read),
})).sort((a, b) => b.weight - a.weight);

const report = {
  project: root,
  folders: projectFolders,
  days: options.days,
  weights: WEIGHTS,
  totals: { ...totals, mainWeight: Math.round(totals.mainWeight), subagentWeight: Math.round(totals.subagentWeight), weight: Math.round(totalWeight) },
  byModel: Object.fromEntries(byModel),
  byBranch: ranked(byBranch, Number).map(([branch, weight]) => ({ branch, share: share(weight, totalWeight) })),
  byDay: Object.fromEntries([...byDay].sort().map(([day, weight]) => [day, Math.round(weight)])),
  context: { medianStart: median(contextStarts), medianPeak: median(contextPeaks), highestPeak: Math.max(0, ...contextPeaks) },
  minutes: { model: minutes(time.model), tools: minutes(time.tools), waitingForOwner: minutes(time.waitingForOwner) },
  parallel: { ...parallel, agents: agentOverlap() },
  waits: { overOneMinute: ranked(longWaits, (wait) => wait.minutes).map(([tool, wait]) => ({ tool, calls: wait.calls, minutes: Math.round(wait.minutes) })), polling: { calls: polling.calls, minutes: Math.round(polling.minutes) } },
  tools: toolRows,
  largestResults: largest.sort((a, b) => b.tokens - a.tokens).slice(0, 15),
  repeats: repeats.sort((a, b) => b.count - a.count).slice(0, 15),
  failureRuns: failureRuns.sort((a, b) => b.times - a.times).slice(0, 15),
  skills: { used: Object.fromEntries(ranked(skills, Number)), installedButUnused: installedSkills().filter((name) => !skills.has(name)) },
  sessions: sessions.sort((a, b) => b.weight - a.weight),
  subagents: subagents.sort((a, b) => b.weight - a.weight),
  otherFoldersInTheseSessions: ranked(otherFolders, Number).slice(0, 10).map(([folder, requests]) => ({ folder, requests })),
};

if (options.out) {
  mkdirSync(options.out, { recursive: true });
  writeFileSync(join(options.out, 'report.json'), JSON.stringify(report, null, 2));
}

const thousands = (value) => (value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : `${Math.round(value / 1000)}K`);
const print = (title, lines) => { if (lines.length) console.log(`\n## ${title}\n${lines.join('\n')}`); };
const { tokens } = totals;

console.log(`# AI usage: ${root} (last ${options.days} days)\nfolders: ${projectFolders.join(', ')}`);
print('Totals', [
  `sessions ${totals.sessions}, subagents ${totals.subagents}, requests ${totals.requests}, compactions ${totals.compactions}`,
  `tokens: input ${thousands(tokens.input)}, cache write ${thousands(tokens.writeShort + tokens.writeLong)}, cache read ${thousands(tokens.read)}, output ${thousands(tokens.output)}`,
  `weighted share: input ${share(tokens.input, totalWeight)}, cache write ${share(tokens.writeShort * WEIGHTS.writeShort + tokens.writeLong * WEIGHTS.writeLong, totalWeight)}, cache read ${share(tokens.read * WEIGHTS.read, totalWeight)}, output ${share(tokens.output * WEIGHTS.output, totalWeight)}`,
  ...(totals.recordedCost ? [`cost recorded by Claude Code for the whole of these sessions, other folders included: $${totals.recordedCost.toFixed(2)}`] : []),
  `main ${share(totals.mainWeight, totalWeight)}, subagents ${share(totals.subagentWeight, totalWeight)}`,
  `context: median start ${contextStarts.length ? thousands(report.context.medianStart) : '-'}, median peak ${thousands(report.context.medianPeak)}, highest ${thousands(report.context.highestPeak)}`,
]);
print('Models, by weighted tokens', ranked(byModel, weigh).map(([model, used]) => `${model}: ${share(weigh(used), totalWeight)}`));
print('Branches, by weighted tokens', report.byBranch.slice(0, 10).map((row) => `${row.branch}: ${row.share}`));
print('Minutes in main sessions', [`model ${report.minutes.model}, tools ${report.minutes.tools}, between turns ${report.minutes.waitingForOwner}`]);
print('Working in parallel', [
  `replies with several tool calls: ${parallel.requestsWithSeveral} of ${parallel.requestsWithCalls} (${share(parallel.requestsWithSeveral, parallel.requestsWithCalls)})`,
  `reads done one by one in a row: ${parallel.readsOneByOne}`,
  `subagents started ${parallel.agentLaunches}, of which together ${parallel.agentsLaunchedTogether}`,
  `subagents at once: most ${report.parallel.agents.mostAtOnce}; ${report.parallel.agents.minutesWithSeveral} of ${report.parallel.agents.minutesWithAny} busy minutes had two or more`,
]);
print('Tool calls over one minute', report.waits.overOneMinute.slice(0, 8).map((row) => `${row.tool}: ${row.calls} calls, ${row.minutes} min`));
print('Sleeping or watching', polling.calls ? [`${report.waits.polling.calls} calls, ${report.waits.polling.minutes} min`] : []);
print('Tools, by weighted tokens of their input, output and re-sending', toolRows.slice(0, 15).map((row) => `${row.name}: ${share(row.weight, totalWeight)}, ${row.calls} calls, ${row.failed} failed, ${row.denied} denied, output ${thousands(row.outputTokens)}, re-sent ${thousands(row.resentTokens)}`));
print('Largest results', report.largestResults.slice(0, 8).map((row) => `${thousands(row.tokens)} ${row.tool} ${row.file ?? ''} ${row.at}`));
print('Same read or command three times or more', report.repeats.slice(0, 8).map((row) => `${row.count}x ${row.what} (${row.transcript})`));
print('Same tool failing three times or more in a row', report.failureRuns.slice(0, 8).map((row) => `${row.times}x ${row.tool} (${row.transcript})`));
print('Skills and slash commands used', Object.entries(report.skills.used).map(([name, count]) => `${name}: ${count}`));
print('Installed skills with no recorded use', report.skills.installedButUnused.length ? [report.skills.installedButUnused.join(', ')] : []);
print('Heaviest sessions', report.sessions.slice(0, 8).map((row) => `${row.id} ${row.start} ${share(row.weight, totalWeight)}, ${row.requests} requests, peak ${thousands(row.peakContext)}, ${row.branches.join(', ')}`));
print('Heaviest subagents', report.subagents.slice(0, 10).map((row) => `${share(row.weight, totalWeight)}, ${row.minutes} min, ${row.calls} calls, ${row.role ?? row.tool}: ${row.task ?? row.id}`));
print('Other folders in the same sessions, not counted', report.otherFoldersInTheseSessions.map((row) => `${row.folder}: ${row.requests} requests`));
