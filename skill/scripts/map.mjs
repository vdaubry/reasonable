// Builds the map page (OUT/index.html) from OUT/map.json: checks the limits, measures every area in the
// source tree (files, lines), reports what the map leaves out, and marks the areas whose walkthrough exists.
// usage: node map.mjs <OUT> [--src <source-repo>] [--shoot <dir>]     (--src defaults to the current directory)
import fs from 'node:fs'; import path from 'node:path';
import { listFiles, countLines, TEST, NOT_CODE, k } from './files.mjs';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const SRC = path.resolve(opt('src') || '.'), SHOOT = opt('shoot'), OUT = path.resolve(args[0] || 'walkthroughs');
const file = path.join(OUT, 'map.json');
if (!fs.existsSync(file)) { console.error(`no map.json in ${OUT}`); process.exit(2); }
const map = JSON.parse(fs.readFileSync(file, 'utf8'));
const problems = [], warnings = [];
const nwords = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const need = (where, obj, key, max) => { if (!obj[key]) problems.push(`${where}: "${key}" is missing`); else if (nwords(obj[key]) > max) problems.push(`${where}: "${key}" has ${nwords(obj[key])} words, at most ${max}`); };

// ── limits: a map is one screen ──
need('map', map, 'project', 4); need('map', map, 'tagline', 12); need('map', map, 'by', 8); need('map', map, 'intro', 40);
const groups = map.groups || [], areas = groups.flatMap(g => g.areas || []);
if (groups.length < 2 || groups.length > 7) problems.push(`${groups.length} groups: a map has 2 to 7`);
if (areas.length < 5 || areas.length > 20) problems.push(`${areas.length} areas: a map has 5 to 20`);
const ROLE = /^(the )?(core|foundations?|capabilit(y|ies)|ways in|entry ?points?|inputs?|outputs?|misc(ellaneous)?|other|general|common|shared|internals?|features?|modules?|components?|services?|logic|backend|system|app(lication)?|main|base|utils?|utilities|helpers?|layers?)( layer| code| logic| services)?$/i;
const ids = new Set();
groups.forEach((g, i) => {
  need(`group ${i + 1}`, g, 'title', 4); need(`group ${i + 1}`, g, 'line', 12);
  if (ROLE.test(g.title || '')) problems.push(`group "${g.title}": an architecture role, not a name this project's people use (see the naming test in SKILL.md)`);
  if ((g.areas || []).length < 1 || g.areas.length > 7) problems.push(`group "${g.title}": ${(g.areas || []).length} areas, a group has 1 to 7`);
});
for (const a of areas) {
  const w = `area "${a.id}"`;
  if (!/^[a-z][a-z0-9-]{1,23}$/.test(a.id || '')) problems.push(`${w}: id must be a short lowercase folder name`);
  if (ids.has(a.id)) problems.push(`${w}: id used twice`); ids.add(a.id);
  need(w, a, 'title', 4); need(w, a, 'line', 14); need(w, a, 'walkthrough', 14);
  if (!a.paths?.length) problems.push(`${w}: "paths" is missing`);
  if (!a.from) problems.push(`${w}: "from" is missing (the doc file or the folder its name comes from)`);
  if (!a.entry?.length || a.entry.length > 5) problems.push(`${w}: "entry" lists one to five files`);
}
for (const a of areas) for (const u of a.uses || []) if (!ids.has(u) || u === a.id) problems.push(`area "${a.id}": uses "${u}", which is not another area`);
if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(JSON.stringify(map))) problems.push('an e-mail address appears in the map');

// ── measure: every tracked text file belongs to one area (longest matching path), to "ignore", or to nothing ──
const files = listFiles(SRC), outRel = path.relative(SRC, OUT) + '/', lines = f => countLines(SRC, f);
// a path is a folder ("src/billing/"), a file, or a pattern: * stands for anything but a slash, ** for anything
const rx = new Map();
const glob = p => { if (!rx.has(p)) rx.set(p, new RegExp('^' + p.split('**').map(s => s.split('*').map(t => t.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + (p.endsWith('/') ? '' : '(/.*)?$'))); return rx.get(p); };
const match = (f, p) => p.includes('*') ? glob(p).test(f) : p.endsWith('/') ? f.startsWith(p) : f === p || f.startsWith(p + '/');
const size = new Map(areas.map(a => [a.id, { files: 0, lines: 0 }])), ignored = new Map((map.ignore || []).map(p => [p, 0])), loose = new Map();
const hit = new Set(), inside = new Map(areas.map(a => [a.id, new Map()]));
let mapped = 0, unmapped = 0, tests = 0;
for (const f of files) {
  if (f.startsWith(outRel) || NOT_CODE.test(f)) continue;
  const n = lines(f); if (n < 0) continue;
  if (TEST.test(f)) { tests += n; continue; }   // tests are never on the map
  let best = null, len = -1, via = '';
  for (const a of areas) for (const p of a.paths || []) if (match(f, p) && p.length > len) { best = a; len = p.length; via = p; hit.add(a.id + ' ' + p); }
  const ign = (map.ignore || []).filter(p => match(f, p)).sort((x, y) => y.length - x.length)[0];
  if (best && !(ign && ign.length > len)) {
    const s = size.get(best.id); s.files++; s.lines += n; mapped += n;
    // what is inside the area: its paths when it has several, else the first level under its path
    const rest = f.slice(via.length).replace(/^\//, ''), first = rest.split('/')[0] + (rest.includes('/') ? '/' : '');
    const key = best.paths.length > 2 || via.includes('*') || !rest ? via.replace(/\/$/, '').split('/').pop() + (via.endsWith('/') ? '/' : '') : first;
    const m = inside.get(best.id); m.set(key, (m.get(key) || 0) + n);
  }
  else if (ign) ignored.set(ign, ignored.get(ign) + n);
  else { unmapped += n; const dir = f.split('/').slice(0, 2).join('/') + (f.split('/').length > 2 ? '/' : ''); loose.set(dir, (loose.get(dir) || 0) + n); }
}
for (const a of areas) {
  if (a.from && !fs.existsSync(path.join(SRC, a.from))) problems.push(`area "${a.id}": "from" names "${a.from}", which does not exist`);
  for (const p of a.paths || []) if (!hit.has(a.id + ' ' + p)) problems.push(`area "${a.id}": path "${p}" matches no tracked file`);
  for (const e of a.entry || []) if (!fs.existsSync(path.join(SRC, e))) problems.push(`area "${a.id}": entry file "${e}" does not exist`);
}
for (const p of map.source || []) if (!fs.existsSync(path.join(SRC, p))) problems.push(`source "${p}" does not exist`);
const cover = mapped + unmapped ? mapped / (mapped + unmapped) : 0;
const top = [...loose].sort((x, y) => y[1] - x[1]).slice(0, 8);
if (cover < 0.7) problems.push(`the areas cover ${Math.round(cover * 100)}% of the code: give the largest unassigned folders to an area, or list them in "ignore" with a reason in your report`);
else if (cover < 0.9) warnings.push(`the areas cover ${Math.round(cover * 100)}% of the code`);

console.log(`\n${map.project} at ${map.commit}: ${areas.length} areas in ${groups.length} groups, ${k(mapped)} lines on the map (${Math.round(cover * 100)}%)`);
for (const g of groups) { console.log(`  ${g.title}`); for (const a of g.areas || []) { const s = size.get(a.id) || { files: 0, lines: 0 }; console.log(`    ${a.id.padEnd(22)} ${String(s.files).padStart(5)} files ${k(s.lines).padStart(7)} lines${fs.existsSync(path.join(OUT, a.id, 'index.html')) ? '   walkthrough built' : ''}`); } }
console.log(`  names taken from: ${areas.filter(a => /\.(md|mdx|rst|adoc)$/i.test(a.from || '')).length} of ${areas.length} areas from a doc, the others from the code tree`);
if (tests) console.log(`  tests, never on the map: ${k(tests)} lines`);
if (ignored.size) console.log('  off the map (ignore): ' + [...ignored].map(([p, n]) => `${p} ${k(n)}`).join(' · '));
if (top.length) console.log('  not assigned: ' + top.map(([p, n]) => `${p} ${k(n)}`).join(' · '));
for (const w of warnings) console.log('warn  ' + w);
for (const p of problems) console.log('FAIL  ' + p);
if (problems.length) { console.log(`map failed: ${problems.length} problem(s). Nothing was written.`); process.exit(1); }

// ── the page ──
const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const ign = [...ignored, ['tests', tests]].filter(([, n]) => n).sort((x, y) => y[1] - x[1]);
const off = [...ign.slice(0, 4).map(([p, n], i) => `${p} ${k(n)}${i ? '' : ' lines'}`), ...(ign.length > 4 ? [`${ign.length - 4} more`] : []), ...(unmapped ? [`not assigned to an area: ${Math.round((1 - cover) * 100)}%`] : [])];
const kids = id => { const all = [...inside.get(id)].sort((x, y) => y[1] - x[1]), top = all.slice(0, 7), rest = all.slice(7);
  return rest.length ? [...top, [`${rest.length} more`, rest.reduce((n, r) => n + r[1], 0)]] : top; };
const data = { project: map.project, commit: map.commit, by: map.by, intro: map.intro, off: off.length ? 'Off the map: ' + off.join(' · ') : '',
  total: { files: [...size.values()].reduce((n, s) => n + s.files, 0), lines: mapped },
  groups: groups.map(g => ({ title: g.title, line: g.line, areas: g.areas.map(a => ({ id: a.id, title: a.title, line: a.line, walkthrough: a.walkthrough, paths: a.paths, kids: kids(a.id), uses: a.uses || [], ...size.get(a.id), built: fs.existsSync(path.join(OUT, a.id, 'index.html')) })) })) };
fs.writeFileSync(path.join(OUT, 'index.html'), fs.readFileSync(path.join(HERE, '../map/template.html'), 'utf8')
  .replaceAll('{{PROJECT}}', esc(map.project)).replaceAll('{{TAGLINE}}', esc(map.tagline)).replace('/*DATA*/null', () => JSON.stringify(data).replace(/</g, '\\u003c')));
console.log(`wrote ${path.relative('.', path.join(OUT, 'index.html'))}`);

// ── look at it: the map at rest, and one area pointed at ──
if (SHOOT) {
  const { withPage, sleep } = await import('./cdp.mjs');
  fs.mkdirSync(SHOOT, { recursive: true });
  await withPage(OUT, { ready: '!!window.MAP' }, async ({ evaluate, shot, logs }) => {
    await shot(path.join(SHOOT, 'map.png'));
    const busiest = areas.map(a => [a.id, (a.uses || []).length + areas.filter(b => (b.uses || []).includes(a.id)).length]).sort((x, y) => y[1] - x[1])[0][0];
    await evaluate(`MAP.focus(${JSON.stringify(busiest)})`); await sleep(900);
    await shot(path.join(SHOOT, 'map-focus.png'));
    const over = await evaluate('MAP.overflow()');
    console.log(`shots: ${path.join(SHOOT, 'map.png')} and map-focus.png (pointing at "${busiest}")`);
    console.log(over.length ? 'FAIL  no room for the name of: ' + over.join(', ') + ' (shorten the title, or merge the area into a neighbour)' : 'areas: every name fits');
    console.log(logs.length ? 'console:\n  ' + [...new Set(logs)].join('\n  ') : 'console: clean');
    if (over.length) process.exitCode = 1;
  });
}
