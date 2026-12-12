// What one run cost: the tokens the host agent processed and the wall-clock time, read from the
// host's own session log (the model cannot see its own usage). Sub-agents are included.
// usage: node usage.mjs start <dir>   records the start time and the host session in <dir>/usage.json
//        node usage.mjs end <dir>     totals the run, saves it in <dir>/usage.json, prints one line
//
// Claude Code: $CLAUDE_CONFIG_DIR (default ~/.claude)/projects/<cwd>/<session>.jsonl, sub-agents in
// <session>/subagents/*.jsonl; the session is $CLAUDE_CODE_SESSION_ID. Every assistant line carries the
// usage of its API response, and a response split over several lines repeats it: counted once per
// message id. Codex: $CODEX_HOME (default ~/.codex)/sessions/YYYY/MM/DD/rollout-*-<thread>.jsonl, sub-agents
// in their own rollout naming the parent thread; the thread is $CODEX_THREAD_ID. Its token_count events
// are cumulative: the run is the last value at the end minus the last value before the start.
// Without those variables, the log is the one that recorded the marker `start` printed.
// Total = every token processed: input, cache writes, cache reads and output. No number is ever guessed:
// a log that cannot be found or read gives "tokens unknown", with the time still shown.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const FIELDS = ['input', 'cacheWrite', 'cacheRead', 'output'];
const zero = () => ({ input: 0, cacheWrite: 0, cacheRead: 0, output: 0, total: 0 });
const lines = f => { try { return fs.readFileSync(f, 'utf8').split('\n'); } catch { return []; } };
const json = l => { try { return JSON.parse(l); } catch { return null; } };
const jsonl = dir => { try { return fs.readdirSync(dir).filter(n => n.endsWith('.jsonl')).map(n => path.join(dir, n)); } catch { return []; } };
const changedSince = (f, t) => { try { return fs.statSync(f).mtimeMs >= t; } catch { return false; } };

export const claudeHome = (env = process.env) => path.join(env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
export const codexHome = (env = process.env) => path.join(env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');

// ── Claude Code ──
export function claudeLog(id, env = process.env) {
  const root = claudeHome(env); let dirs = [];
  try { dirs = fs.readdirSync(root); } catch { return null; }
  return dirs.map(d => path.join(root, d, id + '.jsonl')).find(f => fs.existsSync(f)) || null;
}
// usage of a session between two times (ms), its sub-agents included
export function claudeUsage(main, from, to) {
  const subs = jsonl(main.replace(/\.jsonl$/, '') + '/subagents');
  const seen = new Map(), used = new Set();
  for (const f of [main, ...subs]) lines(f).forEach((l, i) => {
    const o = json(l), u = o?.message?.usage;
    if (o?.type !== 'assistant' || !u) return;
    const t = Date.parse(o.timestamp); if (!(t >= from && t <= to)) return;
    seen.set(o.message.id || o.requestId || `${f}:${i}`, u); used.add(f);
  });
  const s = zero();
  for (const u of seen.values()) {
    s.input += u.input_tokens || 0; s.cacheWrite += u.cache_creation_input_tokens || 0;
    s.cacheRead += u.cache_read_input_tokens || 0; s.output += u.output_tokens || 0;
  }
  s.total = FIELDS.reduce((a, k) => a + s[k], 0);
  return { tokens: s, responses: seen.size, subagents: subs.filter(f => used.has(f)).length };
}

// ── Codex ──
const walk = dir => { try { return fs.readdirSync(dir, { recursive: true }).filter(n => /rollout-.*\.jsonl$/.test(n)).map(n => path.join(dir, n)); } catch { return []; } };
export function codexLog(id, env = process.env) { return walk(codexHome(env)).find(f => f.endsWith('-' + id + '.jsonl')) || null; }
// the first line is the thread's own session_meta (a forked sub-agent copies its parent's after it)
const meta = f => { const p = json(lines(f)[0])?.payload; return { id: p?.id, parent: p?.source?.subagent?.thread_spawn?.parent_thread_id }; };
// usage of one rollout between two times (ms): cumulative at the end minus cumulative before the start
export function codexFileUsage(f, from, to) {
  let before = null, last = null;
  for (const l of lines(f)) {
    const o = json(l), c = o?.payload?.type === 'token_count' && o.payload.info?.total_token_usage;
    if (!c) continue;
    const t = Date.parse(o.timestamp);
    if (t < from) before = c; else if (t <= to) last = c;
  }
  const s = zero(); if (!last) return s;
  const d = k => (last[k] || 0) - (before?.[k] || 0);
  s.total = d('total_tokens') || d('input_tokens') + d('output_tokens');
  s.cacheRead = d('cached_input_tokens'); s.cacheWrite = d('cache_write_input_tokens'); s.output = d('output_tokens');
  s.input = s.total - s.output - s.cacheRead - s.cacheWrite;   // input_tokens counts the cached part too
  return s;
}
// a thread and every sub-agent spawned from it (at any depth) during the window
export function codexUsage(main, from, to, env = process.env) {
  const kids = walk(codexHome(env)).filter(f => f !== main && changedSince(f, from)).map(f => ({ f, ...meta(f) }));
  const ids = new Set([meta(main).id]), files = [main];
  for (let grew = true; grew;) { grew = false; for (const k of kids) if (!files.includes(k.f) && ids.has(k.parent)) { ids.add(k.id); files.push(k.f); grew = true; } }
  const s = zero();
  for (const f of files) { const u = codexFileUsage(f, from, to); for (const k of [...FIELDS, 'total']) s[k] += u[k]; }
  return { tokens: s, subagents: files.length - 1 };
}

// ── the run ──
export function detect(env = process.env) {
  if (env.CLAUDE_CODE_SESSION_ID) return { host: 'claude-code', session: env.CLAUDE_CODE_SESSION_ID };
  if (env.CODEX_THREAD_ID) return { host: 'codex', session: env.CODEX_THREAD_ID };
  return { host: env.CLAUDECODE ? 'claude-code' : 'unknown', session: null };
}
// no session variable: the one log, written during the run, that holds the marker `start` printed
function byMarker(rec, env) {
  const hit = (files, host) => files.filter(f => changedSince(f, Date.parse(rec.started)) && lines(f).some(l => l.includes(rec.marker))).map(log => ({ host, log }));
  let root = []; try { root = fs.readdirSync(claudeHome(env)).map(d => path.join(claudeHome(env), d)); } catch {}
  const found = [...hit(root.flatMap(jsonl), 'claude-code'), ...hit(walk(codexHome(env)), 'codex')];
  return found.length === 1 ? found[0] : null;
}
export function measure(rec, ended, env = process.env) {
  const from = Date.parse(rec.started), to = Date.parse(ended);
  let host = rec.host, log = rec.session && (host === 'claude-code' ? claudeLog(rec.session, env) : host === 'codex' ? codexLog(rec.session, env) : null);
  if (!log && rec.marker) { const m = byMarker(rec, env); if (m) ({ host, log } = m); }
  if (!log) return { host, tokens: null, why: host === 'unknown' ? 'unknown host' : 'no session log found' };
  const r = host === 'codex' ? codexUsage(log, from, to, env) : claudeUsage(log, from, to);
  if (!r.tokens.total) return { host, tokens: null, why: 'no usage recorded in the session log for this run' };
  return { host, ...r };
}

export const fmtTokens = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);
export const fmtTime = ms => { const s = Math.round(ms / 1000), m = Math.round(ms / 60000);
  return s < 60 ? s + ' s' : m < 60 ? m + ' min' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
export const line = (tokens, ms) => `Run: ${tokens
  ? `${fmtTokens(tokens.total)} tokens (${fmtTokens(tokens.cacheRead || 0)} cache read, ${fmtTokens(tokens.cacheWrite || 0)} cache write)`
  : 'tokens unknown'}, ${fmtTime(ms)}`;

// What the page shows about its run (run.js beside index.html): no session id, no marker.
export const runInfo = rec => rec?.ended
  ? { started: rec.started, ended: rec.ended, minutes: rec.minutes, host: rec.host, tokens: rec.tokens ?? null,
      ...(rec.tokens ? { subagents: rec.subagents ?? 0 } : { why: rec.why }) }
  : null;
export const readRun = dir => { try { return runInfo(JSON.parse(fs.readFileSync(path.join(dir, 'usage.json'), 'utf8'))); } catch { return null; } };
export const writeRun = dir => fs.writeFileSync(path.join(dir, 'run.js'),
  `window.RUN = ${JSON.stringify(readRun(dir)).replaceAll('<', '\\u003c')};\n`);

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, dir] = process.argv.slice(2);
  if (!['start', 'end'].includes(cmd) || !dir) { console.error('usage: node usage.mjs start|end <dir>'); process.exit(1); }
  const file = path.join(path.resolve(dir), 'usage.json');
  if (cmd === 'start') {
    const rec = { started: new Date().toISOString(), ...detect(), marker: 'reasonable-run-' + crypto.randomBytes(6).toString('hex') };
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(rec, null, 2) + '\n');
    console.log(`Run started ${rec.started} (host: ${rec.host}, ${rec.marker})`);
  } else {
    const rec = json(lines(file).join('\n'));
    if (!rec?.started) { console.error(`no start recorded in ${file}: run "node usage.mjs start ${dir}" at the beginning of the run`); process.exit(1); }
    const ended = new Date().toISOString(), ms = Date.parse(ended) - Date.parse(rec.started);
    const r = measure(rec, ended);
    // session and marker stay, so that end can be run again
    const out = { started: rec.started, ended, minutes: +(ms / 60000).toFixed(1), host: r.host, session: rec.session, marker: rec.marker,
      tokens: r.tokens, ...(r.tokens ? { subagents: r.subagents } : { why: r.why }) };
    fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
    writeRun(path.dirname(file));
    console.log(line(r.tokens, ms) + (r.tokens ? '' : ` (${r.why})`));
  }
}
