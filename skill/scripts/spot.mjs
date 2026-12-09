// Prints N random claims from facts.md with the code they cite, for the accuracy spot-check.
// usage: node spot.mjs <walkthrough-dir> [n=25] [seed=1] [--src <source-repo>]
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { loadDoc } from './load.mjs';
const args = process.argv.slice(2);
const srcAt = args.indexOf('--src'); const SRC = path.resolve(srcAt >= 0 ? args.splice(srcAt, 2)[1] : '.');
const DIR = path.resolve(args[0] || '.'), N = +(args[1] || 25); let seed = +(args[2] || 1);
const meta = loadDoc(DIR).doc.meta, commit = meta.commit;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const claims = fs.readFileSync(path.join(DIR, 'facts.md'), 'utf8').split('\n').filter(l => l.startsWith('- **'));
const src = (f, where) => (where === 'spec' ? fs.readFileSync(path.join(DIR, meta.spec || 'spec.md'), 'utf8') : commit === 'worktree' ? fs.readFileSync(path.join(SRC, f), 'utf8') : execFileSync('git', ['-C', SRC, 'show', `${where === 'base' ? meta.base : commit}:${f}`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })).split('\n');
for (let i = claims.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [claims[i], claims[j]] = [claims[j], claims[i]]; }
for (const l of claims.slice(0, N)) {
  const m = /^- \*\*(.+?)\*\* (.*) — (`.*)$/.exec(l); if (!m) continue;
  console.log(`\n===== ${m[1]} :: ${m[2]}`);
  for (const r of [...m[3].matchAll(/`([^`]+)`/g)].map(x => x[1])) {
    const [, pre, f, a, b] = /^(?:(base):)?(.+):(\d+)(?:-(\d+))?$/.exec(r); const L = src(f, f === 'spec' && !pre ? 'spec' : pre || 'head');
    console.log(`  --- ${r}`);
    const end = +(b || a), shown = Math.min(end, +a + 59);
    for (let i = +a; i <= shown; i++) console.log(`  ${String(i).padStart(5)}  ${L[i - 1].length > 200 ? L[i - 1].slice(0, 200) + ' …' : L[i - 1]}`);
    if (shown < end) console.log(`         … ${end - shown} more line(s), not printed: read ${f}:${shown + 1}-${end} yourself`);
  }
}
