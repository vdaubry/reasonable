// Loads a walkthrough's authored content (content/*.js) the way the page does, without a browser.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
export const ENGINE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../engine');
export const words = s => (s || '').split(/\s+/).filter(Boolean);
export const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// OUT/map.data.json, written by map.mjs: next to the walkthrough folder, or one level further up (OUT/changes/<name>/)
export const findMap = dir => ['..', '../..'].map(up => path.resolve(dir, up, 'map.data.json')).find(f => fs.existsSync(f));

export function loadDoc(dir) {
  const cdir = path.join(dir, 'content');
  if (!fs.existsSync(cdir)) throw new Error(`no content/ folder in ${dir}`);
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  const map = findMap(dir); if (map) ctx.MAP = JSON.parse(fs.readFileSync(map, 'utf8'));
  const files = fs.readdirSync(cdir).filter(f => f.endsWith('.js')).sort();
  vm.runInContext(fs.readFileSync(path.join(ENGINE, 'helpers.js'), 'utf8'), ctx, { filename: 'helpers.js' });
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(cdir, f), 'utf8'), ctx, { filename: f });
  // round-trip so the result is plain data of this realm
  return { doc: JSON.parse(JSON.stringify(ctx.window.DOC)), files };
}

// Same fold as engine.js: what is visible, with which properties, at step k of a chapter.
export function fold(ch, k) {
  const vis = new Set(), props = structuredClone({ ...ch.nodes, ...(ch.edges || {}) });
  let last;
  for (let i = 0; i <= k; i++) {
    last = ch.steps[i];
    for (const id of words(last.show)) vis.add(id);
    for (const id of words(last.hide)) vis.delete(id);
    for (const id in (last.set || {})) if (props[id]) Object.assign(props[id], last.set[id]);
  }
  const hush = new Set(words(last.quiet === true || last.known ? last.show : last.quiet));
  const focus = last.all || last.known ? ['*'] : [...new Set([...words(last.show).filter(id => !hush.has(id)), ...words(last.focus), ...Object.keys(last.set || {})])].sort();
  return { vis, props, focus };
}
