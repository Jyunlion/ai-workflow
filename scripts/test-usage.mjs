import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const script = resolve(process.argv[2]);
const home = realpathSync(mkdtempSync(join(tmpdir(), 'usage-test-')));
const app = join(home, 'app');
const lookalike = join(home, 'app-two');
const removedWorktree = join(home, 'app-feature');
const logs = join(home, '.claude', 'projects', 'any');
const start = Date.now() - 60 * 60000;
const at = (seconds) => new Date(start + seconds * 1000).toISOString();

const save = (path, lines) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, lines.map((line) => (typeof line === 'string' ? line : JSON.stringify(line))).join('\n'));
};
const reply = (seconds, id, cwd, tokens, content = [], gitBranch = 'feat/one') => ({
  type: 'assistant', uuid: `${id}-${seconds}`, timestamp: at(seconds), cwd, gitBranch,
  message: { id, model: 'test-model', content, usage: { input_tokens: tokens[0], cache_creation_input_tokens: tokens[1], cache_read_input_tokens: tokens[2], output_tokens: tokens[3] } },
});
const call = (id, name, input) => ({ type: 'tool_use', id, name, input });
const result = (seconds, cwd, id, content, isError = false) => ({
  type: 'user', timestamp: at(seconds), cwd, message: { content: [{ type: 'tool_result', tool_use_id: id, content, is_error: isError }] },
});
const prompt = (seconds, cwd, content) => ({ type: 'user', timestamp: at(seconds), cwd, message: { content } });

mkdirSync(join(app, '.agents', 'skills', 'unused'), { recursive: true });
writeFileSync(join(app, '.agents', 'skills', 'unused', 'SKILL.md'), '');
mkdirSync(lookalike);

const read = { file_path: join(app, 'src', 'a.ts') };
const secretCommand = 'TOKEN=hunter2 git push https://hunter2@example.com';
save(join(logs, 'main.jsonl'), [
  prompt(0, app, 'private words'),
  reply(10, 'r1', app, [10, 100, 0, 1], [call('c1', 'Read', read)]),
  reply(11, 'r1', app, [10, 100, 0, 50], [call('c2', 'Bash', { command: secretCommand })]),
  '{broken',
  result(12, app, 'c1', 'x'.repeat(400)),
  result(100, app, 'c2', 'failed', true),
  reply(110, 'r2', app, [0, 0, 100, 5], [call('c3', 'Skill', { skill: 'demo' }), call('a1', 'Agent', {}), call('a2', 'Agent', {})]),
  reply(120, 'r3', app, [0, 0, 100, 5], [call('c4', 'Read', read)]),
  reply(130, 'r4', app, [0, 0, 100, 5], [call('c5', 'Read', read)]),
  reply(140, 'other', lookalike, [9999, 0, 0, 9999]),
  reply(150, 'worktree', removedWorktree, [7, 0, 0, 0]),
]);
save(join(logs, 'main', 'subagents', 'agent-1.jsonl'), [reply(200, 's1', removedWorktree, [1, 0, 0, 1]), reply(260, 's2', removedWorktree, [1, 0, 0, 1])]);
save(join(logs, 'main', 'subagents', 'agent-1.meta.json'), [{ toolUseId: 'a1', description: 'first', agentType: 'general' }]);
save(join(logs, 'main', 'subagents', 'agent-2.jsonl'), [reply(230, 's3', app, [1, 0, 0, 1]), reply(290, 's4', app, [1, 0, 0, 1])]);
save(join(logs, 'main', 'subagents', 'agent-2.meta.json'), [{ toolUseId: 'a2', description: 'second', agentType: 'general' }]);
save(join(logs, 'resumed.jsonl'), [reply(10, 'r1', app, [10, 100, 0, 50])]);

const codex = (seconds, type, payload) => ({ timestamp: at(seconds), type, payload });
const codexTotal = (input, cached, output) => ({ type: 'token_count', info: { total_token_usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: output } } });
const codexSession = (id, cwd) => [
  codex(300, 'session_meta', { id, cwd }),
  codex(301, 'turn_context', { cwd, model: 'other-model' }),
  codex(302, 'response_item', { type: 'function_call', name: 'exec_command', call_id: `${id}-1`, arguments: JSON.stringify({ cmd: 'cat .agents/skills/demo/SKILL.md' }) }),
  codex(303, 'response_item', { type: 'function_call_output', call_id: `${id}-1`, output: 'Process exited with code 1' }),
  codex(304, 'event_msg', codexTotal(100, 40, 10)),
  codex(305, 'event_msg', codexTotal(100, 40, 10)),
  codex(306, 'event_msg', codexTotal(300, 140, 30)),
];
save(join(home, '.codex', 'sessions', '2026', 'one.jsonl'), codexSession('cx1', app));
save(join(home, '.codex', 'sessions', '2026', 'two.jsonl'), codexSession('cx2', lookalike));

const detail = join(home, 'detail');
mkdirSync(detail);
const modelReply = (seconds, id, cwd, model, usage, content = []) => ({
  type: 'assistant', uuid: `${id}-${seconds}`, timestamp: at(seconds), cwd, message: { id, model, content, usage },
});
const written = (short, long, read) => ({ input_tokens: 0, cache_creation_input_tokens: short + long, cache_creation: { ephemeral_1h_input_tokens: long }, cache_read_input_tokens: read, output_tokens: 0 });
const shell = (id, command) => call(id, 'Bash', { command });
const edited = { file_path: join(detail, 'b.ts') };
save(join(logs, 'detail.jsonl'), [
  prompt(0, home, 'start'),
  modelReply(10, 'd1', home, 'claude-opus-5-6', written(700, 0, 0)),
  modelReply(20, 'd2', detail, 'claude-opus-5-6', written(0, 0, 1000), [call('k1', 'Skill', { skill: 'guide' })]),
  result(21, detail, 'k1', 'ok'),
  { ...prompt(21, detail, 's'.repeat(4000)), isMeta: true, sourceToolUseID: 'k1' },
  modelReply(500, 'd3', detail, 'claude-opus-5-6', written(2000, 0, 0), [call('e1', 'Read', edited), call('e2', 'Read', edited)]),
  result(501, detail, 'e1', 'a'),
  result(501, detail, 'e2', 'a'),
  modelReply(510, 'd4', detail, 'claude-opus-5-6', written(0, 0, 2000), [call('e3', 'Edit', edited), call('e4', 'Read', edited)]),
  result(511, detail, 'e3', 'a'),
  result(511, detail, 'e4', 'a'),
  { type: 'system', subtype: 'compact_boundary', timestamp: at(520), cwd: detail },
  { type: 'attachment', timestamp: at(521), cwd: detail, attachment: { type: 'invoked_skills', skills: [{ content: 's'.repeat(800) }] } },
  modelReply(530, 'd5', detail, 'claude-opus-5-6', written(900, 0, 0)),
  { ...prompt(650, detail, 'done'), origin: { kind: 'task-notification' } },
  modelReply(660, 'd6', detail, 'claude-haiku-5-5', written(0, 0, 900), [shell('n1', 'one')]),
  result(661, detail, 'n1', "The user doesn't want to proceed", true),
  modelReply(670, 'd7', detail, 'claude-haiku-5-5', written(0, 0, 900), [shell('n2', 'one')]),
  result(671, detail, 'n2', "The user doesn't want to proceed", true),
  modelReply(680, 'd8', detail, 'claude-haiku-5-5', written(0, 0, 900), [shell('n3', 'one')]),
  result(681, detail, 'n3', "The user doesn't want to proceed", true),
  prompt(741, detail, 'next'),
]);
const longCache = join(home, 'long-cache');
mkdirSync(longCache);
save(join(logs, 'long-cache.jsonl'), [
  modelReply(10, 'l1', longCache, 'test-model', written(0, 1000, 0), [call('l', 'Read', { file_path: join(longCache, 'c.ts') })]),
  result(11, longCache, 'l', 'c'.repeat(400)),
  modelReply(900, 'l2', longCache, 'test-model', written(0, 1000, 0)),
]);

const codexApp = join(home, 'codex-app');
mkdirSync(codexApp);
const codexCall = (seconds, id, name, input) => codex(seconds, 'response_item', { type: 'function_call', name, call_id: id, arguments: JSON.stringify(input) });
const codexOutput = (seconds, id, output) => codex(seconds, 'response_item', { type: 'function_call_output', call_id: id, output });
const codexCount = (seconds, total, last) => codex(seconds, 'event_msg', { type: 'token_count', info: { total_token_usage: total, last_token_usage: last } });
const firstTotal = { input_tokens: 500, cached_input_tokens: 100, cache_write_input_tokens: 300, output_tokens: 10 };
const parentHistory = [
  codex(400, 'turn_context', { cwd: codexApp, model: 'other-model' }),
  codex(401, 'event_msg', { type: 'item_completed', item: { type: 'UserMessage' } }),
  codex(402, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: '<skill>\n<name>chosen</name>\nbody' }] }),
  codexCall(403, 'v1', 'shell', { command: ['bash', '-lc', 'npm test'] }),
  codexOutput(404, 'v1', 'Exit code: 1\nWall time: 1 seconds\nOutput:\nbroken'),
  codexCall(405, 'v2', 'shell', { command: ['npm', 'test'] }),
  codexOutput(406, 'v2', [{ type: 'input_text', text: 'Process exited with code 2\nOutput:\nbroken' }]),
  codexCall(407, 'v3', 'shell', { command: ['git', 'log'] }),
  codexOutput(408, 'v3', 'Exit code: 0\nOutput:\nProcess exited with code 9'),
  codex(409, 'response_item', { type: 'local_shell_call', call_id: 'v4', action: { type: 'exec', command: ['ls'] } }),
  codexCount(410, firstTotal, firstTotal),
];
const codexMeta = (id, source) => codex(399, 'session_meta', { id, cwd: codexApp, source });
save(join(home, '.codex', 'archived_sessions', 'rollout-1.jsonl'), [codexMeta('parent', 'cli'), ...parentHistory, codex(470, 'event_msg', { type: 'user_message' })]);
save(join(home, '.codex', 'sessions', 'rollout-2.jsonl'), [codexMeta('copied', 'cli'), ...parentHistory, codexCount(480, { ...firstTotal, input_tokens: 600 }, { input_tokens: 100, output_tokens: 0 })]);
save(join(home, '.codex', 'sessions', 'rollout-3.jsonl'), [codexMeta('resumed', 'cli'), codexCount(490, { ...firstTotal, input_tokens: 9000 }, { input_tokens: 50, output_tokens: 0 })]);
save(join(home, '.codex', 'sessions', 'rollout-4.jsonl'), [codexMeta('review', { subagent: 'review' }), codexCount(495, { input_tokens: 7, output_tokens: 0 }, { input_tokens: 7, output_tokens: 0 })]);

const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: join(home, '.claude'), CODEX_HOME: join(home, '.codex') };
const measureProject = (project, ...extra) => spawnSync(process.execPath, [script, '--project', project, '--out', join(home, 'out'), ...extra], { env, encoding: 'utf8' });
const measure = (...extra) => measureProject(app, ...extra);
const reportFor = (project) => {
  const { status, stderr } = measureProject(project);
  assert.equal(status, 0, stderr);
  return JSON.parse(readFileSync(join(home, 'out', 'report.json'), 'utf8'));
};

try {
  const first = measure();
  assert.equal(first.status, 0, first.stderr);
  const text = readFileSync(join(home, 'out', 'report.json'), 'utf8');
  const report = JSON.parse(text);
  assert.deepEqual(report.totals.tokens, { input: 10 + 4 + 160, writeShort: 100, writeLong: 0, read: 300 + 140, output: 50 + 15 + 4 + 30 });
  assert.equal(report.totals.requests, 4 + 4 + 2);
  assert.equal(report.totals.sessions, 2);
  assert.equal(report.totals.subagents, 2);
  assert.equal(report.parallel.agentsLaunchedTogether, 2);
  assert.deepEqual(report.parallel.agents, { mostAtOnce: 2, minutesWithAny: 1.5, minutesWithSeveral: 0.5 });
  assert.equal(report.tools.find((tool) => tool.name === 'Bash(git push)').failed, 1);
  assert.equal(report.tools.find((tool) => tool.name === 'exec_command(cat)').failed, 1);
  assert.equal(report.waits.overOneMinute[0].tool, 'Bash(git push)');
  assert.deepEqual(report.repeats.map(({ what, count }) => [what, count]), [[join('src', 'a.ts'), 3]]);
  assert.equal(report.skills.used.demo, 2);
  assert.deepEqual(report.skills.installedButUnused, ['unused']);
  assert.deepEqual(report.otherFoldersInTheseSessions.map((row) => row.folder).sort(), [removedWorktree, lookalike].sort());
  for (const hidden of ['hunter2', 'private words']) assert.ok(!`${text}${first.stdout}`.includes(hidden), `report shows ${hidden}`);

  measure('--also', removedWorktree);
  assert.equal(JSON.parse(readFileSync(join(home, 'out', 'report.json'), 'utf8')).totals.requests, 11);

  const details = reportFor(detail);
  const toolIn = (from, name) => from.tools.find((tool) => tool.name === name);
  assert.equal(details.context.medianStart, 700);
  assert.equal(details.context.medianAfterCompaction, 900);
  assert.deepEqual(details.weights.read, { 'claude-opus-5-6': 0.05, 'claude-haiku-5-5': 0.1 });
  assert.deepEqual(details.cacheRebuilds.map(({ cause, times, tokens }) => [cause, times, tokens]), [['after a pause longer than the cache lasts', 1, 2000], ['after a compaction', 1, 900]]);
  assert.equal(details.minutes.waitingForBackground, 2);
  assert.equal(details.minutes.waitingForOwner, 1);
  assert.equal(toolIn(details, 'Skill').outputTokens, 1001);
  assert.equal(toolIn(details, 'skill text restored after compaction').outputTokens, 200);
  assert.equal(toolIn(details, 'Bash(one)').denied, 3);
  assert.deepEqual(details.failureRuns, []);
  assert.deepEqual(details.repeats.map(({ what }) => what), ['Bash(one)']);

  const long = reportFor(longCache);
  assert.deepEqual(long.cacheRebuilds.map(({ cause }) => cause), ['other']);
  const [readRow] = long.tools;
  assert.equal(readRow.weight, Math.round(readRow.inputTokens * 5 + 100 * 2 + readRow.resentTokens * 0.1));

  const codexReport = reportFor(codexApp);
  assert.deepEqual(codexReport.totals.tokens, { input: 100 + 100 + 50 + 7, writeShort: 300, writeLong: 0, read: 100, output: 10 });
  assert.equal(codexReport.totals.subagents, 1);
  assert.equal(codexReport.skills.used.chosen, 1);
  assert.equal(toolIn(codexReport, 'shell(npm test)').failed, 2);
  assert.equal(toolIn(codexReport, 'shell(git log)').failed, 0);
  assert.equal(toolIn(codexReport, 'shell(ls)').calls, 1);
  assert.equal(codexReport.minutes.waitingForOwner, 1);

  const none = spawnSync(process.execPath, [script, '--project', join(home, '.codex')], { env, encoding: 'utf8' });
  assert.equal(none.status, 3);
} finally {
  rmSync(home, { recursive: true, force: true });
}
