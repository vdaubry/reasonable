// Export one verified walkthrough as a portable, offline viewer. Run on trusted authored content.
import fs from 'node:fs';
import path from 'node:path';
import { ENGINE, loadDoc } from './load.mjs';

const [dir, dest] = process.argv.slice(2);
if (!dir || !dest) throw new Error('usage: node embed.mjs <walkthrough-dir> <output.html>');
const { doc } = loadDoc(dir);
const read = file => fs.readFileSync(path.join(ENGINE, file), 'utf8');
const escape = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const json = JSON.stringify(doc).replaceAll('<', '\\u003c');
const style = read('style.css') + `
.embedded .n.on, .embedded .e.on text { cursor: pointer; pointer-events: auto; }
.embedded .e.on .hit { cursor: pointer; pointer-events: stroke; }
.embedded .selected { opacity: 1 !important; }
.embedded .n.selected { outline: 4px solid var(--accent); }
.embedded .e.selected .ln { stroke: var(--accent); stroke-width: 4; }
`;
const html = read('index.html')
  .replaceAll('{{TITLE}}', () => escape(doc.meta.title))
  .replaceAll('{{SUBTITLE}}', () => escape(doc.meta.subtitle || 'walkthrough'))
  .replaceAll('{{COMMIT}}', () => escape(doc.meta.commit))
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + style + '</style>')
  .replace('<script src="helpers.js"></script>', '')
  .replace('<!--CONTENT-->', () => '<script>window.DOC=' + json + '</script>')
  .replace('<script src="engine.js"></script>', () => '<script>' + read('engine.js') + '</script>\n<script>' + read('embed.js') + '</script>');
fs.writeFileSync(dest, html);
