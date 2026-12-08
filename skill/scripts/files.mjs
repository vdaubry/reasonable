// The project's files as the map sees them: tracked, text, and neither tests nor generated.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';

export const TEST = /(^|\/)(__tests__|__mocks__|tests?|specs?|e2e|fixtures|testdata|cypress|features\/step_definitions)\/|[._-](test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(go|py|rb|exs?|dart|rs)$|Tests?\.(php|java|kt|cs|swift)$/;
export const NOT_CODE = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Gemfile\.lock|Cargo\.lock|poetry\.lock|uv\.lock|composer\.lock|go\.sum|mix\.lock)$|\.(min\.(js|css)|map|snap|svg|lock)$|(^|\/)(node_modules|vendor|dist|build|target|\.git)\//;
export const DOC = /\.(md|mdx|rst|adoc|rdoc)$/i;

export function listFiles(src) {
  try { return execFileSync('git', ['-C', src, 'ls-files'], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean); }
  catch { return fs.readdirSync(src, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => path.relative(src, path.join(d.parentPath, d.name))); }
}
// number of lines, or -1 for a binary, huge or unreadable file
export function countLines(src, f) {
  try { const st = fs.statSync(path.join(src, f)); if (!st.isFile() || st.size > 2e6) return -1;
    const b = fs.readFileSync(path.join(src, f)); if (b.subarray(0, 4096).includes(0)) return -1;
    let n = 0; for (const c of b) if (c === 10) n++; return n; } catch { return -1; }
}
export const k = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
