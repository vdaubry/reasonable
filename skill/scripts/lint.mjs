// Gates on the authored content. Errors fail the build; warnings are printed.
// usage: node lint.mjs <walkthrough-dir>
import { loadDoc, fold, words, strip } from './load.mjs';

export const LIMITS = { firstScreen: 5, newPerStep: 7, known: 14, captionWords: 45, captionIdentifiers: 2, stepsPerChapter: 12 };
const CODE_LIKE = /^\S*(\w_\w|#\w|\(\)|\w!$)\S*$/;   // one token that is a method, an action or a call: snake_case, controller#action, call(), bang!. A class name is a name.
const CHG = ['new', 'mod', 'del'];   // change marks of an impact walkthrough
const MAPKIND = k => k === 'area' || k === 'grp';   // the project's map, drawn by H.radius: the reader knows it, it is not counted
const STATES = { node: ['run', 'hot', 'wait', 'ok', 'err', 'off', 'ink', 'closed'], tok: ['cron', 'wait', 'ok', 'err', 'dead', 'ghost'], edge: ['call', 'async', 'ret', 'err', 'wait'] };

export function lint(doc) {
  const errors = [], warnings = [], seenBefore = new Set();
  const m = doc.meta || {};
  for (const k of ['title', 'commit']) if (!m[k]) errors.push(`meta: "${k}" is missing (call H.meta({ title, subtitle, commit }) in content/00.js)`);
  if (!doc.chapters.length) errors.push('no chapters');
  // one name per thing: meta.words = { 'the name used': 'other names, given up' }
  const given = Object.entries(m.words || {}).flatMap(([name, others]) => (Array.isArray(others) ? others : String(others).split(',')).map(o => o.trim()).filter(Boolean).map(o => ({ name, o, re: new RegExp(`(^|[^\\w-])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(e?s)?(?![\\w-])`, 'i') })));
  const plain = t => strip(String(t || '').replace(/<code>[\s\S]*?<\/code>/g, ' '));
  const named = (t, where) => { const p = plain(t); for (const g of given) if (g.re.test(p)) errors.push(`${where}: "${g.o}" is another name for "${g.name}" (meta.words): one name per thing`); };
  if (!m.words) warnings.push('meta: no word list (H.meta({ words: { name: "other names" } })): nothing checks that a thing keeps one name');
  const chIds = new Set();
  doc.chapters.forEach((ch, c) => {
    const at = s => `${c + 1}.${s + 1}`;
    if (!ch.id || chIds.has(ch.id)) errors.push(`chapter ${c + 1}: id missing or duplicated ("${ch.id}")`);
    chIds.add(ch.id);
    if (!ch.title) errors.push(`chapter ${c + 1}: no title`);
    const nodes = ch.nodes || {}, edges = ch.edges || {};
    for (const id in edges) if (nodes[id]) errors.push(`chapter ${c + 1}: "${id}" is both a node and an edge`);
    const ids = new Set([...Object.keys(nodes), ...Object.keys(edges)]), shown = new Set();
    for (const [id, e] of Object.entries(edges)) for (const end of [e.a, e.b]) if (typeof end === 'string' && !nodes[end.split('.')[0]]) errors.push(`chapter ${c + 1}: edge "${id}" is anchored to unknown node "${end}"`);
    for (const [id, n] of Object.entries(nodes)) if (n.k === 'tok' && n.at && !nodes[n.at]) errors.push(`chapter ${c + 1}: token "${id}" sits at unknown node "${n.at}"`);
    // a state that does not exist for that kind of element renders wrongly (a node state on a token is unreadable)
    const stateOk = (id, v, where) => {
      const e = edges[id], kind = e ? 'edge' : nodes[id]?.k === 'tok' ? 'tok' : 'node', val = e ? v.k : v.st;
      if (val && !STATES[kind].includes(val)) errors.push(`${where}: "${val}" is not a ${e ? 'kind of edge' : 'state of a ' + (kind === 'tok' ? 'token' : 'node')} ("${id}"; allowed: ${STATES[kind].join(', ')})`);
    };
    for (const id of ids) stateOk(id, nodes[id] || edges[id], `chapter ${c + 1}`);
    const chgOk = (id, v, where) => { if (v.chg && !CHG.includes(v.chg)) errors.push(`${where}: "${v.chg}" is not a change mark ("${id}"; allowed: ${CHG.join(', ')}, or '' to clear)`); };
    for (const id of ids) chgOk(id, nodes[id] || edges[id], `chapter ${c + 1}`);
    // a box is named the way the team would say it aloud; the identifier, if the reader would search for it, goes in the sublabel
    for (const [id, n] of Object.entries(nodes)) if (!['code', 'tok', 'store', 'area', 'grp', 'note'].includes(n.k) && CODE_LIKE.test(strip(n.l))) warnings.push(`chapter ${c + 1}: the label of "${id}" reads like code ("${strip(n.l)}"): name it in words, keep the identifier for the sublabel`);
    for (const [id, n] of Object.entries(nodes)) named(n.l, `chapter ${c + 1}, label of "${id}"`);
    for (const [id, e] of Object.entries(edges)) named(e.l, `chapter ${c + 1}, label of arrow "${id}"`);
    if (ch.legend) for (const k of Object.keys(ch.legend)) if (!STATES.node.includes(k)) errors.push(`chapter ${c + 1}: legend names "${k}", which is not a state`);
    if (!ch.steps?.length) { errors.push(`chapter ${c + 1}: no steps`); return; }
    if (ch.steps.length > LIMITS.stepsPerChapter) warnings.push(`chapter ${c + 1}: ${ch.steps.length} steps (above ${LIMITS.stepsPerChapter}: consider splitting the chapter)`);
    let prev = null;
    ch.steps.forEach((st, s) => {
      for (const id of [...words(st.show), ...words(st.hide), ...words(st.focus), ...Object.keys(st.set || {})]) if (!ids.has(id)) errors.push(`${at(s)}: unknown element "${id}"`);
      for (const f of st.fx || []) if (!ids.has(f[1])) errors.push(`${at(s)}: fx on unknown element "${f[1]}"`);
      for (const [id, v] of Object.entries(st.set || {})) if (ids.has(id)) { stateOk(id, v, at(s)); chgOk(id, v, at(s)); }
      if (st.known) for (const id of words(st.show)) if ((nodes[id] || edges[id])?.chg) errors.push(`${at(s)}: "${id}" carries a change mark in a step that shows what the reader already knows`);
      for (const id of words(typeof st.quiet === 'string' ? st.quiet : '')) if (!words(st.show).includes(id)) errors.push(`${at(s)}: quiet names "${id}", which this step does not show`);
      for (const [id, v] of Object.entries(st.set || {})) if (nodes[id]?.k === 'tok' ? v.at && !nodes[v.at] : false) errors.push(`${at(s)}: token "${id}" moved to unknown node "${v.at}"`);
      // an element is new to the reader the first time its id appears in the whole walkthrough
      const fresh = words(st.show).filter(id => !seenBefore.has(id) && !shown.has(id) && !MAPKIND(nodes[id]?.k));
      words(st.show).forEach(id => shown.add(id));
      if (st.known) { if (fresh.length > LIMITS.known) errors.push(`${at(s)}: ${fresh.length} elements in a step that shows what the reader already knows (max ${LIMITS.known}): draw the part the change touches, not the whole area`); }
      else if (c === 0 && s === 0 && fresh.length > LIMITS.firstScreen) errors.push(`${at(s)}: the first screen shows ${fresh.length} elements (max ${LIMITS.firstScreen})`);
      else if (fresh.length > LIMITS.newPerStep) errors.push(`${at(s)}: ${fresh.length} new elements in one step (max ${LIMITS.newPerStep}): ${fresh.join(' ')}`);
      const n = strip(st.cap).split(' ').filter(Boolean).length;
      if (!n) errors.push(`${at(s)}: no caption`);
      named(st.cap, at(s));
      for (const [id, v] of Object.entries(st.set || {})) if (v.l) named(v.l, `${at(s)}, label set on "${id}"`);
      if (n > LIMITS.captionWords) errors.push(`${at(s)}: caption is ${n} words (max ${LIMITS.captionWords})`);
      const idents = (st.cap.match(/<code>/g) || []).length;
      if (idents > LIMITS.captionIdentifiers) warnings.push(`${at(s)}: ${idents} identifiers in one caption (above ${LIMITS.captionIdentifiers}): say what the code does, name at most the one the reader would search for`);
      if (!(st.r || []).length) errors.push(`${at(s)}: no code reference`);
      for (const r of st.r || []) if (!/^(base:)?[\w@.\/+-]+:\d+(-\d+)?$/.test(r)) errors.push(`${at(s)}: bad reference "${r}" (want path/file.ext:12 or :12-40; in an impact walkthrough also base:path/file.ext:12-40 and spec:12-40)`);
      const S = fold(ch, s);
      const sig = JSON.stringify([[...S.vis].sort(), [...S.vis].sort().map(id => S.props[id]), S.focus]);
      if (!S.vis.size) errors.push(`${at(s)}: nothing is visible`);
      else if (sig === prev && !(st.fx || []).length) errors.push(`${at(s)}: nothing visibly changes (same picture as the previous step, no motion)`);
      prev = sig;
    });
    for (const id of ids) if (!shown.has(id)) errors.push(`chapter ${c + 1}: element "${id}" is never shown`);
    shown.forEach(id => seenBefore.add(id));
  });
  return { errors, warnings };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { doc } = loadDoc(process.argv[2] || '.');
  const { errors, warnings } = lint(doc);
  for (const w of warnings) console.log('warn  ' + w);
  for (const e of errors) console.log('FAIL  ' + e);
  console.log(`lint: ${errors.length} failure(s), ${warnings.length} warning(s)`);
  process.exit(errors.length ? 1 : 0);
}
