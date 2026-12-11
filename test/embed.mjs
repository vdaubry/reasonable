// Exercise the actual exported viewer with an opaque origin, including its initial deep selection.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withPage } from '../skill/scripts/cdp.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sample = path.join(root, 'examples/orchestrator');
const doc = JSON.parse(fs.readFileSync(path.join(sample, 'walkthrough.json'), 'utf8'));
const ch = doc.chapters[0];
const firstEdge = ch.steps.find(step => step.show.some(id => ch.elements[id]?.kind === 'edge'));
const edge = firstEdge.show.find(id => ch.elements[id]?.kind === 'edge');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'reasonable-embed-'));
try {
  const exported = path.join(temp, 'snapshot.html');
  execFileSync(process.execPath, [path.join(root, 'skill/scripts/embed.mjs'), sample, exported]);
  const html = fs.readFileSync(exported, 'utf8');
  fs.writeFileSync(path.join(temp, 'index.html'), `<iframe sandbox="allow-scripts"></iframe><script>
    const frame = document.querySelector('iframe');
    const { port1, port2 } = new MessageChannel();
    const next = () => new Promise(resolve => { port1.onmessage = event => resolve(event.data); });
    window.selection = next();
    frame.onload = () => frame.contentWindow.postMessage(
      { type: 'walk:connect', step: ${JSON.stringify(firstEdge.id)}, element: ${JSON.stringify(edge)} }, '*', [port2]);
    frame.srcdoc = ${JSON.stringify(html).replaceAll('<', '\\u003c')};
    window.move = target => {
      const result = next();
      port1.postMessage({ type: 'walk:navigate', ...target });
      return result;
    };
  </script>`);
  await withPage(temp, { ready: '!!window.selection' }, async ({ evaluate }) => {
    // Surface a missing handshake as a failed check instead of waiting indefinitely.
    const read = expr => evaluate(`Promise.race([${expr}, new Promise(resolve => setTimeout(() => resolve(null), 3000))])`);
    const selected = await read('window.selection');
    assert.equal(selected?.step, firstEdge.id);
    assert.equal(selected?.kind, 'edge');
    assert.equal(selected?.element, edge);
    assert.equal(selected?.commit, doc.commit);
    assert.equal((await read("move({step:'1.1'})"))?.element, '');
    assert.equal((await read("move({step:'0.0'})"))?.type, 'walk:error');
  });
  console.log('Sandboxed selection, navigation and invalid target passed.');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
