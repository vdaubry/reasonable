// Prints the structure of a project, and nothing of its content: the documentation as a table of contents
// (files and their headings), then the code as a folder tree with sizes and file names. This is the only
// input the map needs. Tests, lockfiles, vendored and generated files are left out.
// usage: node tree.mjs [--src <source-repo>] [--out <walkthroughs-folder>]
import fs from 'node:fs'; import path from 'node:path';
import { listFiles, countLines, TEST, NOT_CODE, DOC, k } from './files.mjs';
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const SRC = path.resolve(opt('src') || '.'), outRel = path.relative(SRC, path.resolve(opt('out') || path.join(SRC, 'walkthroughs'))) + '/';

const docs = [], root = { dirs: new Map(), files: [], n: 0, lines: 0 };
let tests = 0;
for (const f of listFiles(SRC)) {
  if (f.startsWith(outRel) || NOT_CODE.test(f) || /(^|\/)\.[^/]+\//.test(f)) continue;
  const n = countLines(SRC, f); if (n < 0) continue;
  if (TEST.test(f)) { tests += n; continue; }
  if (DOC.test(f)) { docs.push(f); continue; }
  const parts = f.split('/'); let d = root; d.n++; d.lines += n;
  for (const p of parts.slice(0, -1)) { if (!d.dirs.has(p)) d.dirs.set(p, { dirs: new Map(), files: [], n: 0, lines: 0 }); d = d.dirs.get(p); d.n++; d.lines += n; }
  d.files.push([parts.at(-1), n]);
}
console.log(`# Structure of ${path.basename(SRC)}: ${root.n} code files, ${k(root.lines)} lines, ${docs.length} documentation files (left out: ${k(tests)} lines of tests, lockfiles, vendored and generated files)`);

// ── documentation: every file with its headings; this is how the team itself cuts the project ──
console.log(`\n## Documentation: ${docs.length} files` + (docs.length ? '' : '\n(none)'));
const heads = f => { let fence = false; const out = [];
  for (const l of fs.readFileSync(path.join(SRC, f), 'utf8').split('\n')) { if (/^(```|~~~)/.test(l)) fence = !fence; else if (!fence && /^#{1,2} \S/.test(l)) out.push(l.replace(/^#+ /, '').replace(/[`*_]/g, '').trim()); }
  return out; };
const shown = docs.length > 150 ? docs.filter(f => f.split('/').length <= 3).slice(0, 150) : docs;
for (const f of shown) { const h = heads(f); console.log(`${f}${h.length ? ' — ' + h.slice(0, 9).join(' · ') + (h.length > 9 ? ` · +${h.length - 9}` : '') : ''}`); }
if (shown.length < docs.length) console.log(`(+${docs.length - shown.length} deeper documentation files not listed)`);

// ── code: folders with their size, file names without their extension; a folder under 1% of the code is not opened ──
console.log('\n## Code');
const stem = f => f.replace(/(?!^)\.[^.]+$/, '');
function show(d, name, depth) {
  const pad = '  '.repeat(depth), names = d.files.sort((a, b) => b[1] - a[1]).map(f => stem(f[0]));
  const list = names.length ? ': ' + names.slice(0, 45).join(', ') + (names.length > 45 ? `, +${names.length - 45} more` : '') : '';
  const open = depth < 5 && (d.lines >= root.lines * .01 || depth < 2);
  const closed = !open && d.dirs.size ? ` [${[...d.dirs.keys()].slice(0, 12).join('/, ')}/${d.dirs.size > 12 ? ', …' : ''}]` : '';
  if (name) console.log(`${pad}${name}/ (${d.n} files, ${k(d.lines)})${open ? list : ''}${closed}`);
  else if (names.length) console.log(`(root)${list}`);
  if (open) for (const [n, c] of [...d.dirs].sort((a, b) => b[1].lines - a[1].lines)) show(c, n, name ? depth + 1 : 0);
}
show(root, '', 0);
