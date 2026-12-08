// Screenshots of steps, taken in real time (the page animates; a virtual-time capture comes out blank).
// usage: node shoot.mjs <walkthrough-dir|url> <outdir> [steps...] [--size 1440x900] [--wait 1800]
//   steps: "3.5" one step · "3" a whole chapter · nothing = every step.   --wait 450 catches a step mid-transition.
import fs from 'node:fs'; import path from 'node:path'; import { withPage, sleep } from './cdp.mjs';
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? args.splice(i, 2)[1] : dflt; };
const [width, height] = opt('size', '1440x900').split('x').map(Number), wait = +opt('wait', 1800);
const [target, outdir, ...want] = args;
if (!target || !outdir) { console.error('usage: node shoot.mjs <walkthrough-dir|url> <outdir> [steps...] [--size WxH] [--wait ms]'); process.exit(2); }
fs.mkdirSync(outdir, { recursive: true });
await withPage(target, { width, height }, async ({ evaluate, shot, logs }) => {
  const counts = (await evaluate('WALK.state()')).steps;
  const all = counts.flatMap((n, c) => Array.from({ length: n }, (_, s) => `${c + 1}.${s + 1}`));
  const steps = want.length ? all.filter(id => want.includes(id) || want.includes(id.split('.')[0])) : all;
  let last = '';
  for (const id of steps) {
    const [c, s] = id.split('.').map(Number);
    // arrive from the previous step, settled, so the screenshot shows what a reader pressing Space sees
    if (s === 1) await evaluate(`WALK.go(${c - 1}, 0)`);
    else { if (last !== `${c}.${s - 1}`) { await evaluate(`WALK.go(${c - 1}, ${s - 2})`); await sleep(1500); } await evaluate('WALK.next()'); }
    last = id;
    await sleep(wait);
    const file = path.join(outdir, `${String(c).padStart(2, '0')}.${String(s).padStart(2, '0')}.png`);
    await shot(file); console.log(file);
  }
  console.log(logs.length ? 'console:\n  ' + [...new Set(logs)].join('\n  ') : 'console: clean');
});
