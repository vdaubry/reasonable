// Serves the walkthroughs with a chat: click a box, an arrow or the caption and ask. No dependencies.
//
//   node serve.mjs <OUT> [--src <repo>] [--port 4173] [--model sonnet] [--effort low]
//   node serve.mjs --mount /a=<OUT>,src=<repo> --mount /b=<OUT>,remote=<host>:<repo>[,claude=<path there>] …
//                                              several projects on one server; remote = the repository is on another machine (ssh)
//
// The pages on disk stay as built: the chat is added on the way out. A question is answered by Claude Code, started
// in the repository with three tools (Read, Grep, Glob) and nothing else: it cannot write, run a command or read
// outside the repository. The server tells it where the reader is: the walkthrough, the step on screen, the element
// clicked and the code that step cites, so most answers need no search at all.
// It listens on 127.0.0.1 only. Anyone who can reach it can ask about the repository: do not expose it.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFile } from 'node:child_process';
import { loadDoc, fold, strip, words, ENGINE } from './load.mjs';

const args = process.argv.slice(2), opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : dflt; };
const PORT = +opt('port', 4173), MODEL = opt('model', 'sonnet'), EFFORT = opt('effort', 'low'), CLAUDE = opt('claude', 'claude'), SRC = opt('src', '.');
const mounts = [];
for (let m; (m = opt('mount')); ) {
  const [head, ...rest] = m.split(','), [prefix, out] = head.split('='), o = Object.fromEntries(rest.map(kv => kv.split('=')));
  mounts.push({ prefix: '/' + prefix.replace(/^\/|\/$/g, ''), out: path.resolve(out), src: o.src && path.resolve(o.src), remote: o.remote, claude: o.claude });
}
if (args[0]) mounts.push({ prefix: '', out: path.resolve(args[0]), src: path.resolve(SRC), remote: opt('remote') });
if (!mounts.length) { console.error('usage: node serve.mjs <OUT> [--src <repo>] [--port 4173] [--model sonnet]'); process.exit(1); }
mounts.sort((a, b) => b.prefix.length - a.prefix.length);
const CHAT = path.resolve(ENGINE, '../chat');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', md: 'text/plain; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const RULES = `You answer questions from an engineer who is reading a step-by-step visual walkthrough of this codebase. Your working directory is the repository. Each question comes with what the reader has on screen: the walkthrough, the step, the element they clicked, and the code that step cites.

How to answer
- The first sentence is the answer. No preamble, no "let me look", no recap of the question.
- Then at most two short paragraphs of what the reader needs to believe it: the condition, the order, the exception. 50 to 110 words in all. No headings, no tables; a list only when the answer is a list.
- Write for someone reading, not searching. Say what the code does in plain words ("after ten idle minutes", not the name of the constant). At most three identifiers in the whole answer, each in \`backticks\`, each one the reader would actually search for.
- Ground every claim in code. The excerpts you are given are the starting point; when they are not enough, read or search the repository (Read, Grep, Glob), one or two hops, then answer. Do not explore further than the question needs. Never announce what you are about to do: search first, write the whole answer after.
- If the code does not say, say so in one sentence. Never guess, and never present a guess as a finding.
- End with one line: "Sources: path:line, path:line" (at most four, only lines you actually read).
- Name an element by the words on its label, never by its kind or its id ("the bar", "oldbar"): the reader sees the label only. Not every element is code that runs: an example value, a note, a state or a gauge stands for something. Asked what such an element does, say what it stands for and where the code decides it.
- You can point at what is on the reader's screen: write [the label](el:ID) with an id from the "On screen" list, or [step 3.2](step:3.2) to send them to a step. Use it when the answer is about another element on screen, at most twice.

A figure, only when it earns its place
- When the answer is a structure the reader has to see (a sequence of more than three calls, a branching path, what depends on what), add ONE figure after the prose. When the answer is a fact, a reason or a yes/no: text only.
- A figure is a fenced block tagged figure containing JSON, and nothing else. You give nodes and arrows, never coordinates. At most 9 nodes, labels of 1 to 4 words, the detail in "sub" (under 40 characters).
- Boxes and arrows: {"type":"flow","title":"…","dir":"right","nodes":[{"id":"a","kind":"box","label":"…","sub":"…"}],"edges":[{"from":"a","to":"b","label":"…"}]}
  kind: box (a step or component), mod (a module or file), ext (outside the system), store (data at rest), guard (a check), exit (a refusal or early return), state, note. dir: right or down.
  Optional on a node: "st": "ok" | "err" | "wait" | "off", and "chg": "new" | "mod" | "del" for what a change adds, alters or removes. Optional on an edge: "k": "async" | "ret" | "err".
- Who calls whom, in order: {"type":"sequence","title":"…","actors":[{"id":"a","label":"…"}],"messages":[{"from":"a","to":"b","label":"…"}]} with at most 5 actors and 10 messages.
- The prose must stand without the figure.`;

/* ── what the reader has on screen, as text ── */
const docs = new Map();
function walkthrough(dir) {
  const stamp = fs.readdirSync(path.join(dir, 'content')).map(f => fs.statSync(path.join(dir, 'content', f)).mtimeMs).join();
  if (docs.get(dir)?.stamp !== stamp) docs.set(dir, { stamp, doc: loadDoc(dir).doc });
  return docs.get(dir).doc;
}
const REF = /^(base:)?([\w@.\/+-]+):(\d+)(?:-(\d+))?$/;
const line = (id, p) => `- ${id} · ${p.k || 'box'} · "${strip(p.l)}"${p.s ? ` (${strip(p.s)})` : ''}${p.st ? ` · state ${p.st}` : ''}${p.chg ? ` · ${{ new: 'ADDED', mod: 'CHANGED', del: 'REMOVED' }[p.chg]} by the change` : ''}`;
function screen(doc, step, element) {
  const m = /^(\d+)\.(\d+)$/.exec(step || ''), ch = doc.chapters[m ? m[1] - 1 : 0]; if (!ch) throw new Error('unknown step');
  const k = Math.min(ch.steps.length - 1, Math.max(0, m ? m[2] - 1 : 0)), st = ch.steps[k], S = fold(ch, k), meta = doc.meta, c = doc.chapters.indexOf(ch) + 1;
  const impact = !!meta.base, refs = new Set(st.r || []), out = [];
  out.push(`Walkthrough: "${meta.title} · ${meta.subtitle || ''}"${impact ? `, which explains a change (${meta.kind || 'change'}) to an engineer who knows the system. Code before the change is commit ${meta.base}; after it, ${meta.commit}.` : `, of the code at commit ${meta.commit}.`}`);
  out.push(`Chapters: ${doc.chapters.map((x, i) => `${i + 1} ${x.title}`).join(' · ')}`);
  out.push(`The reader is at step ${c}.${k + 1} (chapter "${ch.title}", step ${k + 1} of ${ch.steps.length}). Caption on screen:\n"${strip(st.cap)}"`);
  const nodes = [...S.vis].filter(id => ch.nodes[id] && !['lane', 'grp', 'tok', 'act'].includes(S.props[id].k)), edges = [...S.vis].filter(id => (ch.edges || {})[id]);
  const name = spec => Array.isArray(spec) ? '·' : spec.split('.')[0];
  out.push(`On screen (id · kind · label):\n${nodes.slice(0, 40).map(id => line(id, S.props[id])).join('\n')}`);
  if (edges.length) out.push(`Arrows on screen:\n${edges.slice(0, 40).map(id => { const e = S.props[id]; return `- ${id} · ${name(e.a)} → ${name(e.b)}${e.l ? ` · "${strip(e.l)}"` : ''}${e.chg ? ` · ${e.chg}` : ''}`; }).join('\n')}`);
  if (element) {
    const p = S.props[element]; if (!p || !S.vis.has(element)) throw new Error('unknown element');
    const isEdge = !!(ch.edges || {})[element], said = [];
    ch.steps.forEach((s, i) => { if (i <= k && (words(s.show).includes(element) || (s.set || {})[element] || words(s.focus).includes(element))) { said.push(`  step ${c}.${i + 1}: "${strip(s.cap)}"`); (s.r || []).forEach(r => refs.add(r)); } });
    out.push(`The reader clicked ${isEdge ? `the arrow ${name(p.a)} → ${name(p.b)}${p.l ? ` "${strip(p.l)}"` : ''}` : `"${strip(p.l)}"`} (id ${element}). What the walkthrough said when it showed it:\n${said.slice(-4).join('\n')}`);
  }
  return { text: out.join('\n\n'), refs: [...refs].filter(r => REF.test(r)).slice(0, 10), meta };
}

/* the cited lines, read for the model so that it does not have to: local repository, or over ssh */
const run = (cmd, argv, input) => new Promise(ok => { const p = execFile(cmd, argv, { encoding: 'utf8', maxBuffer: 1 << 24, timeout: 8000 }, (err, out) => ok(err ? '' : out)); if (input != null) p.stdin.end(input); });
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;
async function excerpts(mount, dir, refs, meta) {
  const cited = refs.map(r => REF.exec(r)).map(([, base, file, a, b]) => ({ key: (base || '') + file, base, file, spec: file === 'spec' && !base, from: +a, to: Math.min(+(b || a), +a + 59) }));
  const files = new Map(cited.map(c => [c.key, c])), text = new Map(), specFile = path.join(dir, meta.spec || 'spec.md');
  const code = [...files.values()].filter(c => !c.spec);
  if (mount.remote && code.length) {   // one connection for all the files
    const [host, repo] = mount.remote.split(':'), mark = '@@@walkthrough-file ';
    const out = await run('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=6', host, `cd ${q(repo)} && ${code.map((c, i) => `echo ${q(mark + i)}; ${c.base ? `git show ${q(meta.base + ':' + c.file)}` : `cat -- ${q(c.file)}`} 2>/dev/null; echo`).join('; ')}`]);
    out.split(mark).slice(1).forEach(part => { const n = part.indexOf('\n'); text.set(code[+part.slice(0, n)].key, part.slice(n + 1)); });
  } else for (const c of code) {
    if (c.base) text.set(c.key, await run('git', ['-C', mount.src, 'show', `${meta.base}:${c.file}`]));
    else { const f = path.resolve(mount.src, c.file); if (f.startsWith(mount.src + path.sep) && fs.existsSync(f)) text.set(c.key, fs.readFileSync(f, 'utf8')); }
  }
  if (files.has('spec') && fs.existsSync(specFile)) text.set('spec', fs.readFileSync(specFile, 'utf8'));
  const parts = [];
  for (const c of cited) {
    if (!text.get(c.key)) continue;
    const L = text.get(c.key).split('\n').slice(c.from - 1, c.to).map((l, i) => `${String(c.from + i).padStart(5)}  ${l.length > 180 ? l.slice(0, 180) + ' …' : l}`);
    parts.push(`--- ${c.spec ? 'the specification' : c.base ? `BEFORE the change (commit ${meta.base}), ${c.file}` : c.file}:${c.from}-${c.to}\n${L.join('\n')}`);
    if (parts.join('\n').length > 14000) break;
  }
  return parts.join('\n\n');
}

/* ── one question ── */
let busy = 0;
async function chat(req, res, mount, dir) {
  let body = ''; for await (const c of req) { body += c; if (body.length > 20000) return res.writeHead(413).end(); }
  let ask; try { ask = JSON.parse(body); } catch { return res.writeHead(400).end(); }
  const question = String(ask.question || '').trim().slice(0, 2000), session = /^[0-9a-f-]{36}$/.test(ask.session || '') ? ask.session : '';
  if (!question) return res.writeHead(400).end();
  res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const send = o => { if (!res.writableEnded) res.write(JSON.stringify(o) + '\n'); };
  if (busy >= 2) { send({ t: 'error', text: 'Two questions are already being answered. Try again in a moment.' }); return res.end(); }
  busy++; const t0 = Date.now(); let child, done = false, timer;
  const finish = () => { if (!done) { done = true; busy--; clearTimeout(timer); res.end(); } };
  try {
    const S = screen(walkthrough(dir), ask.step, ask.element ? String(ask.element) : ''), code = await excerpts(mount, dir, S.refs, S.meta);
    const prompt = `${S.text}${code ? `\n\nThe code these steps cite:\n\n${code}` : ''}\n\nThe reader asks: ${question}`;
    const argv = ['-p', '--model', MODEL, ...(EFFORT ? ['--effort', EFFORT] : []), '--tools', 'Read,Grep,Glob', '--strict-mcp-config', '--setting-sources', '', '--system-prompt', RULES,
      '--output-format', 'stream-json', '--verbose', '--include-partial-messages', ...(session ? ['--resume', session] : [])];
    if (mount.remote) { const [host, repo] = mount.remote.split(':'); child = spawn('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=6', host, `cd ${q(repo)} && exec ${mount.claude || CLAUDE} ${argv.map(q).join(' ')}`]); }
    else child = spawn(CLAUDE, argv, { cwd: mount.src });
    timer = setTimeout(() => { send({ t: 'error', text: 'No answer after three minutes.' }); child.kill('SIGKILL'); }, 180000);
    res.on('close', () => { if (!done) child.kill('SIGKILL'); });
    child.stdin.end(prompt);
    let buf = '', err = '', answered = false; const said = [];   // the text of every turn: a model sometimes starts its answer before it searches
    child.stderr.on('data', d => { err = (err + d).slice(-600); });
    child.stdout.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        let m; try { m = JSON.parse(buf.slice(0, i)); } catch { m = null; } buf = buf.slice(i + 1); if (!m) continue;
        const ev = m.type === 'stream_event' && !m.parent_tool_use_id ? m.event : null;
        if (ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta') send({ t: 'delta', text: ev.delta.text });
        else if (ev?.type === 'message_start') send({ t: 'turn' });
        else if (m.type === 'assistant' && !m.parent_tool_use_id) for (const b of m.message?.content || []) { if (b.type === 'text' && b.text.trim()) said.push(b.text.trim()); if (b.type === 'tool_use') { const i = b.input || {}; send({ t: 'tool', text: b.name === 'Read' ? `reading ${path.relative(mount.remote ? mount.remote.split(':')[1] : mount.src, i.file_path || '') || i.file_path}` : `searching ${i.pattern || ''}`.slice(0, 90) }); } }
        else if (m.type === 'result') { answered = true; m.is_error ? send({ t: 'error', text: String(m.result || 'The answer failed.').slice(0, 300) }) : send({ t: 'done', text: said.join('\n\n') || m.result, session: m.session_id, ms: Date.now() - t0, cost: m.total_cost_usd, turns: m.num_turns }); }
      }
    });
    child.on('error', e => { send({ t: 'error', text: `Could not start ${CLAUDE}: ${e.code || e.message}` }); finish(); });
    child.on('close', () => { if (!answered && !res.writableEnded) send({ t: 'error', text: 'The answer stopped early. ' + err.trim().split('\n').pop().slice(0, 200) }); finish(); });
  } catch (e) { send({ t: 'error', text: e.message }); finish(); }
}

/* the home page when several projects are served: each project, its map, its walkthroughs and the changes explained */
function home() {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const found = (root, rel = '', depth = 0) => !fs.existsSync(path.join(root, rel)) || depth > 2 ? [] : fs.readdirSync(path.join(root, rel), { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.'))
    .flatMap(d => { const r = path.posix.join(rel, d.name); return fs.existsSync(path.join(root, r, 'content')) && fs.existsSync(path.join(root, r, 'index.html')) ? [r] : found(root, r, depth + 1); });
  const item = (m, r) => { try { const meta = walkthrough(path.join(m.out, r)).meta; return `<li><a href="${esc(m.prefix + '/' + r + '/')}">${esc(meta.title)}</a> <span>${meta.kind === 'pr' ? 'pull request' : meta.kind === 'spec' ? 'spec' : 'walkthrough'} · ${esc(meta.subtitle || '')}</span></li>`; } catch { return ''; } };
  const block = m => { let name = m.prefix.slice(1); try { name = JSON.parse(fs.readFileSync(path.join(m.out, 'map.json'), 'utf8')).project || name; } catch {}
    return `<section><h2>${esc(name)} <span>${esc(m.prefix)}</span></h2><ul>${fs.existsSync(path.join(m.out, 'index.html')) ? `<li><a href="${esc(m.prefix)}/">The map</a> <span>one picture of the project</span></li>` : ''}${found(m.out).sort().map(r => item(m, r)).join('')}</ul></section>`; };
  return `<!doctype html><meta charset="utf-8"><title>Walkthroughs</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif;color:#0b0d12;background:#fbfbfd;max-width:760px;margin:56px auto;padding:0 24px}h1{font-size:22px;letter-spacing:-.01em}h2{font-size:16px;margin:30px 0 6px}ul{list-style:none;padding:0;margin:0}li{padding:5px 0;border-top:1px solid #e6e8ee}a{color:#0071e3;text-decoration:none;font-weight:600}span{color:#6e7480;font-size:14px;margin-left:8px}p{color:#6e7480}</style><h1>Walkthroughs</h1><p>Click any box, arrow or caption in a walkthrough to ask about it.</p>${mounts.slice().sort((a, b) => a.prefix.localeCompare(b.prefix)).map(block).join('')}`;
}

/* ── pages ── */
const inside = (root, p) => { const f = path.resolve(root, '.' + path.posix.normalize('/' + p)); return f === root || f.startsWith(root + path.sep) ? f : null; };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'); let p = decodeURIComponent(url.pathname);
    res.setHeader('content-security-policy', CSP); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
    if (p.startsWith('/_ask/')) { const f = inside(CHAT, p.slice(6)); if (!f || !fs.existsSync(f)) return res.writeHead(404).end(); return res.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)], 'cache-control': 'no-cache' }).end(fs.readFileSync(f)); }
    const mount = mounts.find(m => p === m.prefix || p.startsWith(m.prefix + '/')); if (!mount) return p === '/' ? res.writeHead(200, { 'content-type': TYPES.html, 'cache-control': 'no-cache' }).end(home()) : res.writeHead(404).end();
    p = p.slice(mount.prefix.length) || '/';
    if (req.method === 'POST' && p.endsWith('/_chat')) {
      const dir = inside(mount.out, p.slice(0, -6)); if (!dir || !fs.existsSync(path.join(dir, 'content'))) return res.writeHead(404).end();
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return res.writeHead(403).end();   // a page from elsewhere cannot ask
      return chat(req, res, mount, dir);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    let f = inside(mount.out, p); if (!f) return res.writeHead(404).end();
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!p.endsWith('/')) return res.writeHead(301, { location: mount.prefix + p + '/' + url.search }).end(); f = path.join(f, 'index.html'); }
    const dir = path.dirname(f), walk = fs.existsSync(path.join(dir, 'content')), base = path.basename(f);
    if (walk && ['engine.js', 'style.css', 'helpers.js'].includes(base)) f = path.join(ENGINE, base);   // the chat needs the current engine, whatever the page was built with
    if (!fs.existsSync(f) || /(^|\/)\.[^/]/.test(p)) return res.writeHead(404).end();
    let data = fs.readFileSync(f);
    if (walk && base === 'index.html') data = String(data).replace('</head>', '<link rel="stylesheet" href="/_ask/chat.css">\n</head>').replace('</body>', '<script src="/_ask/fig.js"></script>\n<script src="/_ask/chat.js"></script>\n</body>');
    res.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(req.method === 'HEAD' ? undefined : data);
  } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`walkthroughs with chat: http://127.0.0.1:${PORT}/   (${mounts.map(m => `${m.prefix || '/'} → ${m.out}`).join(', ')}; answers by ${MODEL})`));
