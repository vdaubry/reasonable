// Export one verified walkthrough as a portable, offline viewer. Run on trusted authored content.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { ENGINE, loadDoc } from './load.mjs';
import { readRun } from './usage.mjs';

const [dir, dest] = process.argv.slice(2);
if (!dir || !dest) throw new Error('usage: node embed.mjs <walkthrough-dir> <output.html>');
const { doc } = loadDoc(dir);
const read = file => fs.readFileSync(path.join(ENGINE, file), 'utf8');
const json = JSON.stringify({ ...doc, run: readRun(dir) }).replaceAll('<', '\\u003c');
const style = read('style.css') + `
.embedded .n.on, .embedded .e.on text { cursor: pointer; pointer-events: auto; }
.embedded .e.on .hit { cursor: pointer; pointer-events: stroke; }
.embedded .selected { opacity: 1 !important; }
.embedded .n.selected { outline: 4px solid var(--accent); }
.embedded .e.selected .ln { stroke: var(--accent); stroke-width: 4; }
`;
// Keep the runtime independent of the drawing so a host can pin it and import data alone.
const boot = `window.DOC=JSON.parse(document.getElementById('walk-data').textContent);
window.RUN=DOC.run||null;
const title=document.querySelector('#title');
title.firstChild.textContent=DOC.meta.title+' ';
title.querySelector('span').textContent='· '+(DOC.meta.subtitle || 'walkthrough');
document.title=DOC.meta.title;
document.querySelector('#run code').textContent=DOC.meta.commit;`;
const scripts = [boot, read('engine.js'), read('embed.js')];
const hashes = scripts.map(js => "'sha256-" + createHash('sha256').update(js).digest('base64') + "'");
const policy = `default-src 'none'; script-src ${hashes.join(' ')}; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'`;
const html = read('index.html')
  .replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replaceAll('{{TITLE}}', 'Walkthrough').replaceAll('{{SUBTITLE}}', '').replaceAll('{{COMMIT}}', '')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + style + '</style>')
  .replace('<script src="helpers.js"></script>', '')
  .replace('<script src="run.js"></script>', '')
  .replace('<!--CONTENT-->', () => '<script id="walk-data" type="application/json">' + json + '</script>')
  .replace('<script src="engine.js"></script>', () => scripts.map(js => '<script>' + js + '</script>').join('\n'));
fs.writeFileSync(dest, html);
