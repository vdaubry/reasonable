// The run's usage, read from small Claude Code and Codex session logs.   node test/usage.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { claudeUsage, codexUsage, codexFileUsage, detect, fmtTokens, fmtTime, line, runInfo, readRun, writeRun } from '../skill/scripts/usage.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const FIX = path.join(root, 'test/fixtures/usage');
const SCRIPT = path.join(root, 'skill/scripts/usage.mjs');
const claudeLog = path.join(FIX, 'claude/projects/-tmp-proj/s1.jsonl');
const codexDir = path.join(FIX, 'codex/sessions/2025/01/01');
const at = s => Date.parse(`2025-01-01T${s}:00.000Z`);
const from = at('10:01'), to = at('10:30');
const codexEnv = { CODEX_HOME: path.join(FIX, 'codex') };
// the host's variables are dropped, so the tests behave the same inside an agent session
const clean = extra => ({ PATH: process.env.PATH, HOME: os.tmpdir(), ...extra });
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'reasonable-usage-'));
const run = (args, env) => spawnSync(process.execPath, [SCRIPT, ...args], { env, encoding: 'utf8' });
const record = (dir, rec) => fs.writeFileSync(path.join(dir, 'usage.json'), JSON.stringify(rec));
const saved = dir => JSON.parse(fs.readFileSync(path.join(dir, 'usage.json'), 'utf8'));

test('Claude Code: one count per response, sub-agents included, only inside the run', () => {
  const r = claudeUsage(claudeLog, from, to);
  // responses B and C of the session, D of the sub-agent; B is written three times and D twice
  assert.deepEqual(r.tokens, { input: 6, cacheWrite: 310, cacheRead: 3500, output: 110, total: 3926 });
  assert.equal(r.responses, 3);
  assert.equal(r.subagents, 1);
});

test('Claude Code: the window decides what counts', () => {
  assert.equal(claudeUsage(claudeLog, 0, Infinity).tokens.total, 3926 + 1010 + 10);
  assert.equal(claudeUsage(claudeLog, at('10:06'), to).tokens.total, 2031 + 743);
});

test('Codex: cumulative at the end minus before the start, repeated events changing nothing', () => {
  const u = codexFileUsage(path.join(codexDir, 'rollout-2025-01-01T09-58-00-t1.jsonl'), from, to);
  assert.deepEqual(u, { input: 200, cacheWrite: 100, cacheRead: 1700, output: 40, total: 2040 });
});

test('Codex: sub-agents at any depth are added, other sessions are not', () => {
  const r = codexUsage(path.join(codexDir, 'rollout-2025-01-01T09-58-00-t1.jsonl'), from, to, codexEnv);
  assert.deepEqual(r.tokens, { input: 500, cacheWrite: 100, cacheRead: 2000, output: 65, total: 2665 });
  assert.equal(r.subagents, 2);
});

test('the host is known from its own variable', () => {
  assert.deepEqual(detect({ CLAUDE_CODE_SESSION_ID: 's1' }), { host: 'claude-code', session: 's1' });
  assert.deepEqual(detect({ CODEX_THREAD_ID: 't1' }), { host: 'codex', session: 't1' });
  assert.deepEqual(detect({}), { host: 'unknown', session: null });
});

test('the line shown to the user', () => {
  assert.equal(fmtTokens(4_213_000), '4.2M'); assert.equal(fmtTokens(512_400), '512k'); assert.equal(fmtTokens(900), '900');
  assert.equal(fmtTime(42_000), '42 s'); assert.equal(fmtTime(38 * 60_000), '38 min'); assert.equal(fmtTime(65 * 60_000), '1 h 05 min');
  assert.equal(line({ total: 4_213_000, cacheRead: 3_900_000, cacheWrite: 180_000 }, 38 * 60_000), 'Run: 4.2M tokens (3.9M cache read, 180k cache write), 38 min');
  assert.equal(line(null, 38 * 60_000), 'Run: tokens unknown, 38 min');
});

test('start records the host and its session', () => {
  const dir = path.join(temp(), 'area');
  const r = run(['start', dir], clean({ CODEX_THREAD_ID: 't1' }));
  assert.equal(r.status, 0, r.stderr);
  const rec = saved(dir);
  assert.equal(rec.host, 'codex'); assert.equal(rec.session, 't1');
  assert.ok(Math.abs(Date.parse(rec.started) - Date.now()) < 60_000);
  assert.match(r.stdout, new RegExp(rec.marker));
});

test('end totals the session named at the start and saves the breakdown', () => {
  const dir = temp();
  record(dir, { started: '2025-01-01T10:01:00.000Z', host: 'claude-code', session: 's1' });
  const r = run(['end', dir], clean({ CLAUDE_CONFIG_DIR: path.join(FIX, 'claude') }));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Run: 4k tokens \(\d+k? cache read, \d+k? cache write\), \d+ h \d\d min\n$/);   // ends now, so the reply after the fixture's run counts
  const rec = saved(dir);
  assert.equal(rec.tokens.total, 3926 + 10); assert.equal(rec.subagents, 1); assert.equal(rec.host, 'claude-code');
  assert.ok(rec.ended && rec.minutes > 0);
  const again = run(['end', dir], clean({ CLAUDE_CONFIG_DIR: path.join(FIX, 'claude') }));   // end can be run twice
  assert.match(again.stdout, /^Run: 4k tokens \(/); assert.equal(saved(dir).tokens.total, 3926 + 10);
});

test('end finds the log by the marker when the host gave no session variable', () => {
  const dir = temp(), home = temp();
  fs.cpSync(path.join(FIX, 'claude'), home, { recursive: true });
  const log = path.join(home, 'projects/-tmp-proj/s1.jsonl');
  fs.appendFileSync(log, JSON.stringify({ type: 'user', timestamp: '2025-01-01T10:01:30.000Z', message: { content: [{ type: 'tool_result', content: 'Run started (reasonable-run-abc123)' }] } }) + '\n');
  record(dir, { started: '2025-01-01T10:01:00.000Z', host: 'unknown', session: null, marker: 'reasonable-run-abc123' });
  const r = run(['end', dir], clean({ CLAUDE_CONFIG_DIR: home, CODEX_HOME: temp() }));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(saved(dir).host, 'claude-code');
  assert.equal(saved(dir).tokens.total, 3926 + 10);
});

test('an unreadable log gives "tokens unknown", never a number', () => {
  const dir = temp();
  record(dir, { started: new Date(Date.now() - 30_000).toISOString(), host: 'claude-code', session: 'gone', marker: 'reasonable-run-none' });
  const r = run(['end', dir], clean({ CLAUDE_CONFIG_DIR: temp(), CODEX_HOME: temp() }));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Run: tokens unknown, (30|31) s \(no session log found\)\n$/);
  assert.equal(saved(dir).tokens, null);
});

test('end without start says so', () => {
  const r = run(['end', temp()], clean({}));
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /no start recorded/);
});

test('the page gets the finished run, without the session id or marker', () => {
  const dir = temp();
  writeRun(dir);
  assert.equal(fs.readFileSync(path.join(dir, 'run.js'), 'utf8'), 'window.RUN = null;\n');
  record(dir, { started: 's', ended: 'e', minutes: 6.5, host: 'claude-code', session: 'secret', marker: 'm',
    tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10 }, subagents: 0 });
  writeRun(dir);
  const page = fs.readFileSync(path.join(dir, 'run.js'), 'utf8');
  assert.deepEqual(runInfo(saved(dir)), { started: 's', ended: 'e', minutes: 6.5, host: 'claude-code',
    tokens: { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10 }, subagents: 0 });
  assert.ok(!page.includes('secret') && !page.includes('"m"'));
  record(dir, { started: 's', session: 'secret' });
  assert.equal(readRun(dir), null, 'a run still in progress shows nothing');
});
