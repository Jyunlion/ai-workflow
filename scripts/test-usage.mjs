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

const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: join(home, '.claude'), CODEX_HOME: join(home, '.codex') };
const measure = (...extra) => spawnSync(process.execPath, [script, '--project', app, '--out', join(home, 'out'), ...extra], { env, encoding: 'utf8' });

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

  const none = spawnSync(process.execPath, [script, '--project', join(home, '.codex')], { env, encoding: 'utf8' });
  assert.equal(none.status, 3);
} finally {
  rmSync(home, { recursive: true, force: true });
}
