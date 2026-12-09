// Minimal headless-Chrome driver over the DevTools protocol (Node 22+: built-in fetch and WebSocket). No dependencies.
// One Chrome per call; it is killed and its profile removed when the callback returns or throws.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const CANDIDATES = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'];
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// target: a walkthrough folder (opened from disk) or an http(s) URL
export const pageUrl = target => /^https?:/.test(target) ? target : 'file://' + path.resolve(target, 'index.html');

export async function withPage(target, { width = 1440, height = 900, ready: isReady = '!!window.WALK' } = {}, fn) {
  const bin = CANDIDATES.find(c => c && fs.existsSync(c));
  if (!bin) throw new Error('Chrome not found: set CHROME=/path/to/chrome');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-')), port = 9400 + Math.floor(Math.random() * 500);
  const chrome = spawn(bin, ['--headless=new', '--no-first-run', '--disable-extensions', '--hide-scrollbars', '--ignore-certificate-errors', '--disable-ipc-flooding-protection',
    `--user-data-dir=${profile}`, `--window-size=${width},${height}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
  const logs = []; let dead = false; chrome.on('exit', () => { dead = true; }); chrome.on('error', () => { dead = true; });
  try {
    let tab;
    for (let i = 0; i < 80 && !tab && !dead; i++) { await sleep(150); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
    if (!tab) throw new Error('Chrome did not start (' + bin + ').\n'
      + 'Inside a sandbox such as Codex, Chrome cannot run: run this same command outside the sandbox (ask for escalated permissions),\n'
      + 'alone, as `node <absolute path of the script> <arguments>`. See "Codex CLI" in the README.\n'
      + 'Do not deliver a page whose screenshots were not looked at.');
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const pending = new Map();
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
      else if (d.method === 'Runtime.consoleAPICalled') logs.push(`console.${d.params.type}: ` + d.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
      else if (d.method === 'Runtime.exceptionThrown') logs.push('exception: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 300));
      else if (d.method === 'Network.loadingFailed') logs.push(`network: ${d.params.errorText}`);
      else if (d.method === 'Log.entryAdded') logs.push(`log.${d.params.entry.level}: ${d.params.entry.text.slice(0, 300)}`);
    };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.result?.exceptionDetails) throw new Error('page error: ' + (r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text));
      return r.result?.result?.value;
    };
    const shot = async file => fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
    for (const d of ['Runtime', 'Network', 'Log', 'Page']) await send(d + '.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });   // exact viewport
    await send('Page.navigate', { url: pageUrl(target) });
    let ready = false;
    for (let i = 0; i < 50 && !ready; i++) { await sleep(200); try { ready = await evaluate(isReady); } catch {} }
    if (!ready) throw new Error(`no page at ${pageUrl(target)} (build it first)\n  ` + logs.join('\n  '));
    await sleep(600);
    return await fn({ evaluate, shot, logs });
  } finally {
    try { chrome.kill('SIGKILL'); } catch {}
    await sleep(200); try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}
