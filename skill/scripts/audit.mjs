// Opens the built page and checks what only a browser can tell:
//   rewind   every step reached directly, by pressing forward, by pressing back and by its deep link is the same picture (FAILS otherwise)
//   console  errors and warnings (FAIL)
//   layout   boxes or labels that overlap, leave the figure, or overflow; captions too tall (REPORTED: look at those steps and judge)
// usage: node audit.mjs <walkthrough-dir|url> [--size 1440x900]
import fs from 'node:fs'; import path from 'node:path'; import { withPage } from './cdp.mjs';
const args = process.argv.slice(2);
const i = args.indexOf('--size'); const [width, height] = (i >= 0 ? args.splice(i, 2)[1] : '1440x900').split('x').map(Number);
const inPage = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'audit-page.js'), 'utf8');
const bad = await withPage(args[0] || '.', { width, height }, async ({ evaluate, logs }) => {
  const r = await evaluate(inPage);
  const errs = [...new Set(logs)];
  console.log(`rewind: ${r.rewind.length ? `FAIL (${r.rewind.length})\n  ` + r.rewind.slice(0, 12).join('\n  ') : `ok (${r.steps} steps: direct = forward = backward = deep link)`}`);
  console.log(`console: ${errs.length ? 'FAIL\n  ' + errs.join('\n  ') : 'clean'}`);
  const layout = [...r.overlaps, ...r.overflow];
  console.log(`layout at ${width}x${height}: ${layout.length ? layout.length + ' thing(s) to look at\n  ' + layout.join('\n  ') : 'nothing flagged'}`);
  return r.rewind.length + errs.length;
});
process.exit(bad ? 1 : 0);
