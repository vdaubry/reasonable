// Lays a change over the map: which areas a diff touches and how much, and what in it deserves a look before merging.
// usage: node touch.mjs <OUT> <base>..<head> [--src <source-repo>]     (--src defaults to the current directory)
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { owner, TEST, k } from './files.mjs';
const args = process.argv.slice(2);
const srcAt = args.indexOf('--src'); const SRC = path.resolve(srcAt >= 0 ? args.splice(srcAt, 2)[1] : '.');
const OUT = path.resolve(args[0] || 'reasonable'), range = args[1] || '';
const [base, head] = range.split('..');
if (!base || !head) { console.error('usage: node touch.mjs <OUT> <base>..<head> [--src <source-repo>]'); process.exit(2); }
const map = JSON.parse(fs.readFileSync(path.join(OUT, 'map.json'), 'utf8'));
const git = (...a) => execFileSync('git', ['-C', SRC, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const areas = map.groups.flatMap(g => g.areas.map(a => ({ ...a, group: g.title })));

const status = new Map(git('diff', '--name-status', '--no-renames', base, head).trim().split('\n').filter(Boolean).map(l => { const [s, f] = l.split('\t'); return [f, s]; }));
const files = git('diff', '--numstat', '--no-renames', base, head).trim().split('\n').filter(Boolean).map(l => { const [a, d, f] = l.split('\t'); return { f, add: a === '-' ? 0 : +a, del: d === '-' ? 0 : +d, s: status.get(f) || 'M' }; });
const sum = list => `${String(list.length).padStart(3)} file(s)  +${k(list.reduce((n, x) => n + x.add, 0))} −${k(list.reduce((n, x) => n + x.del, 0))}`;
const churn = x => x.add + x.del, show = (list, n = 14) => { const top = [...list].sort((x, y) => churn(y) - churn(x));
  for (const x of top.slice(0, n)) console.log(`      ${x.s} ${x.f}  +${x.add} −${x.del}`); if (top.length > n) console.log(`      … ${top.length - n} smaller file(s)`); };

const byArea = new Map(), tests = [], ignored = [], loose = [], outRel = path.relative(SRC, OUT) + '/';
for (const x of files) {
  if (x.f.startsWith(outRel)) continue;   // the generated pages themselves, when they are committed
  if (TEST.test(x.f)) { tests.push(x); continue; }
  const o = owner(x.f, areas, map.ignore || []);
  if (o.area) (byArea.get(o.area.id) || byArea.set(o.area.id, []).get(o.area.id)).push(x); else if (o.ignored) ignored.push(x); else loose.push(x);
}
const commits = git('log', '--format=%h %s', `${base}..${head}`).trim().split('\n').filter(Boolean);
console.log(`\nchange ${git('rev-parse', '--short', base).trim()}..${git('rev-parse', '--short', head).trim()}: ${commits.length} commit(s), ${sum(files).trim()}`);
for (const c of commits.slice(0, 15)) console.log('  ' + c.slice(0, 110)); if (commits.length > 15) console.log(`  … ${commits.length - 15} more`);

console.log(`\nAREAS TOUCHED: ${byArea.size} of ${areas.length}   (pass these ids to H.radius({ touched: [...] }))`);
for (const [id, list] of [...byArea].sort((x, y) => y[1].reduce((n, f) => n + churn(f), 0) - x[1].reduce((n, f) => n + churn(f), 0))) {
  const a = areas.find(a => a.id === id), nw = list.filter(x => x.s === 'A').length, gone = list.filter(x => x.s === 'D').length;
  console.log(`\n  ${id}  —  ${a.title} (${a.group})   ${sum(list).trim()}${nw ? `, ${nw} new` : ''}${gone ? `, ${gone} deleted` : ''}`); show(list);
}
const also = (title, list, n = 8) => { if (list.length) { console.log(`\n${title}: ${sum(list).trim()}`); show(list, n); } };
also('TESTS (never on the map; they say what the change itself checks)', tests, 20);
also('OFF THE MAP (ignore)', ignored); also('NOT ASSIGNED TO AN AREA', loose);

// things an engineer wants to know before merging, whatever the area
const WATCH = [['data migrations and schema', /(^|\/)(migrations?|migrate)\/|(^|\/)(schema\.(rb|sql|prisma|graphql)|structure\.sql)$/], ['dependencies', /(^|\/)(Gemfile|package\.json|requirements[^/]*\.txt|pyproject\.toml|Cargo\.toml|composer\.json|go\.mod|mix\.exs)(\.lock)?$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Gemfile\.lock|Cargo\.lock|poetry\.lock|uv\.lock|composer\.lock|go\.sum)$/],
  ['configuration, deployment, CI', /^(config|deploy|infra|\.github|\.circleci|k8s|helm|terraform)\/|(^|\/)(Dockerfile|Procfile|docker-compose[^/]*\.ya?ml|\.env[^/]*)$/], ['routes and public interface', /(^|\/)(routes?\.(rb|ts|js|php|py)|urls\.py|openapi[^/]*|[^/]*\.proto)$/], ['translations', /(^|\/)(locales?|i18n|translations?|lang)\//], ['documentation', /\.(md|mdx|rst|adoc)$/i]];
console.log('\nWATCH LIST');
for (const [title, rx] of WATCH) { const list = files.filter(x => rx.test(x.f)); if (list.length) { console.log(`  ${title}: ${sum(list).trim()}`); for (const x of list.slice(0, 6)) console.log(`      ${x.s} ${x.f}  +${x.add} −${x.del}`); if (list.length > 6) console.log(`      … ${list.length - 6} more`); } }
console.log(`\nuntouched: ${areas.filter(a => !byArea.has(a.id)).map(a => a.id).join(' ') || 'none'}`);
