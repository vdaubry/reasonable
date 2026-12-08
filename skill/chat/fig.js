/* Small figures for chat answers. The model gives a list of nodes and edges, with no coordinates; this file places
   them and draws them with the walkthrough's own kinds, states and change marks (style.css), using the engine's
   arrow routing (WALK.route). Nothing from the spec reaches the page as HTML: labels are set as text. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const KINDS = new Set(['box', 'mod', 'ext', 'store', 'guard', 'exit', 'state', 'note']);
  const STATES = new Set(['hot', 'run', 'ok', 'err', 'wait', 'off', 'ink']), SIGN = { new: '+', mod: '~', del: '−' }, EDGES = new Set(['async', 'ret', 'err', 'wait']);
  const txt = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const pen = document.createElement('canvas').getContext('2d'), FONT = getComputedStyle(document.body).fontFamily;
  const tw = (t, size, weight) => { pen.font = `${weight} ${size}px ${FONT}`; return pen.measureText(t).width; };

  function clean(n) {
    const k = KINDS.has(n.kind) ? n.kind : 'box', l = txt(n.label, 44), s = k === 'note' ? '' : txt(n.sub, 54), pad = k === 'guard' ? 56 : 26;
    const w = Math.round(Math.min(320, Math.max(k === 'note' ? 80 : 124, tw(l, 17.5, 620) + pad + 10, s ? Math.min(s.length, 34) * 7.9 + pad : 0)));
    const lines = s ? Math.ceil(s.length * 7.9 / (w - pad)) : 0;
    return { id: String(n.id), k, l, s, st: STATES.has(n.st) ? n.st : '', chg: SIGN[n.chg] ? n.chg : '', w, h: k === 'note' ? 36 : s ? 49 + 17 * lines : k === 'box' || k === 'ext' || k === 'store' ? 54 : 46 };
  }

  /* boxes and arrows. Ranks by longest path from the sources; an arrow that jumps a rank gets a slot in each rank it
     crosses, so it never runs behind a box; an arrow that closes a loop goes around the outside. */
  function flow(spec) {
    const down = spec.dir === 'down', nodes = (spec.nodes || []).filter(n => n && n.id != null).slice(0, 12).map(clean), by = new Map(nodes.map(n => [n.id, n]));
    const edges = (spec.edges || []).filter(e => e && by.has(String(e.from)) && by.has(String(e.to)) && String(e.from) !== String(e.to)).slice(0, 18)
      .map(e => ({ from: String(e.from), to: String(e.to), l: txt(e.label, 30), k: EDGES.has(e.k) ? e.k : '', chg: SIGN[e.chg] ? e.chg : '' }));
    const out = new Map(nodes.map(n => [n.id, []])); edges.forEach(e => out.get(e.from).push(e));
    const seen = new Map(), order = [];
    const visit = id => { seen.set(id, 1); for (const e of out.get(id)) { if (seen.get(e.to) === 1) e.back = true; else if (!seen.has(e.to)) visit(e.to); } seen.set(id, 2); order.unshift(id); };
    nodes.forEach(n => { if (!seen.has(n.id)) visit(n.id); });
    nodes.forEach(n => { n.r = 0; });
    for (const id of order) for (const e of out.get(id)) if (!e.back) by.get(e.to).r = Math.max(by.get(e.to).r, by.get(id).r + 1);
    const ranks = []; nodes.forEach(n => (ranks[n.r] ||= []).push(n));
    const fwd = edges.filter(e => !e.back && by.get(e.to).r > by.get(e.from).r), around = edges.filter(e => !fwd.includes(e));
    // a box that several labelled arrows reach or leave on one side is made long enough to keep their labels apart
    for (const n of nodes) for (const list of [fwd.filter(e => e.from === n.id && e.l), fwd.filter(e => e.to === n.id && e.l)]) if (list.length > 1) {
      if (down) n.w = Math.max(n.w, Math.min(460, (list.length + 1) * (Math.max(...list.map(e => e.l.length)) * 7.8 + 22))); else n.h = Math.max(n.h, 24 * (list.length + 1));
    }
    for (const e of fwd) { e.chain = [by.get(e.from)]; for (let r = by.get(e.from).r + 1; r < by.get(e.to).r; r++) { const d = { slot: true, r, w: down ? 18 : 0, h: down ? 0 : 18 }; ranks[r].push(d); e.chain.push(d); } e.chain.push(by.get(e.to)); }
    // order inside a rank: next to what it is linked to in the rank before, then in the rank after, then before again
    const links = (n, dir) => fwd.flatMap(e => { const i = e.chain.indexOf(n); return i < 0 || !e.chain[i + dir] ? [] : [e.chain[i + dir].i]; });
    ranks.forEach(col => col.forEach((n, i) => { n.i = i; }));
    for (const dir of [-1, 1, -1]) for (const col of dir < 0 ? ranks : [...ranks].reverse()) {
      col.forEach(n => { const p = links(n, dir); n.b = p.length ? p.reduce((a, b) => a + b, 0) / p.length : n.i; });
      col.sort((a, b) => a.b - b.b || a.i - b.i).forEach((n, i) => { n.i = i; });
    }
    // place: m = along the reading direction, c = across it
    const M = down ? 'y' : 'x', C = down ? 'x' : 'y', ms = down ? 'h' : 'w', cs = down ? 'w' : 'h', gapC = down ? 40 : 26;
    const extent = col => col.reduce((s, n) => s + n[cs], 0) + (col.length - 1) * gapC, widest = Math.max(...ranks.map(extent));
    const c0 = 16 + (down ? 0 : around.length ? 10 + 20 * around.length : 0), gaps = []; let m = 16;
    ranks.forEach((col, r) => {
      const size = Math.max(...col.map(n => n[ms])); let c = c0 + (widest - extent(col)) / 2;
      for (const n of col) { n[C] = c; n[M] = m + (size - n[ms]) / 2; if (n.slot) { n[M] = m; n[ms] = size; } c += n[cs] + gapC; }
      const text = Math.max(0, ...fwd.filter(e => e.chain[0].r === r).map(e => e.l.length));
      const gap = down ? (text ? 66 : 50) : Math.max(70, text * 7.8 + 50);
      gaps[r] = { from: m + size, to: m + size + gap }; m += size + gap;
    });
    const mid = n => n[C] + n[cs] / 2, along = (n, list, i) => n[C] + n[cs] * (i + 1) / (list.length + 1);
    // where arrows reach a box: those that come from one side take that side, the one from furthest away nearest the middle, so none cross
    for (const n of nodes) {
      const list = fwd.filter(e => e.chain.at(-1) === n), near = e => -e.chain[0].r, left = e => mid(e.chain.at(-2)) < mid(n) - 1, right = e => mid(e.chain.at(-2)) > mid(n) + 1;
      [...list.filter(left).sort((x, y) => near(x) - near(y)), ...list.filter(e => !left(e) && !right(e)), ...list.filter(right).sort((x, y) => near(y) - near(x))].forEach((e, i) => { e.b = along(n, list, i); });
    }
    // an arrow that jumps ranks runs straight in line with its arrival point when nothing stands there
    for (const e of fwd) {
      const slots = e.chain.slice(1, -1); if (!slots.length) continue;
      const free = slots.every(d => ranks[d.r].every(o => o.slot || e.b < o[C] - 14 || e.b > o[C] + o[cs] + 14));
      if (free) slots.forEach(d => { d[C] = e.b - d[cs] / 2; });
    }
    // where arrows leave a box: in the order of where they go next
    for (const n of nodes) { const list = fwd.filter(e => e.chain[0] === n), next = e => e.chain.length > 2 ? mid(e.chain[1]) : e.b; list.sort((x, y) => next(x) - next(y)).forEach((e, i) => { e.a = along(n, list, i); }); }
    const pt = (mm, cc) => down ? [cc, mm] : [mm, cc], P = Object.fromEntries(nodes.map(n => [n.id, n])), E = [];
    const named = (n, end) => fwd.filter(e => e.l && (end === 'a' ? e.chain[0] : e.chain.at(-1)) === n).length;
    for (const e of fwd) {
      // the label sits on a straight stretch next to the box that has the fewest labels on that side; the arrow turns at the other end of the gap
      const A = e.chain[0], B = e.chain.at(-1), via = [], atSource = named(B, 'b') > named(A, 'a'), first = gaps[A.r], last = gaps[B.r - 1]; let c = e.a;
      e.chain.slice(1).forEach(d => {
        const g = gaps[d.r - 1], to = d === B ? e.b : mid(d); if (Math.abs(to - c) <= 1) return;
        const turn = g === first && atSource ? g.to - 18 : g === last && !atSource ? g.from + 18 : (g.from + g.to) / 2;
        via.push(pt(turn, c), pt(turn, to)); c = to;
      });
      const turns = k => via.length ? (down ? via[k][1] : via[k][0]) : null;
      const span = atSource ? [first.from, via.length && turns(0) <= first.to ? turns(0) : first.to] : [via.length && turns(via.length - 1) >= last.from ? turns(via.length - 1) : last.from, last.to];
      const at = (span[0] + span[1]) / 2, side = atSource ? e.a : e.b;
      E.push({ a: pt(A[M] + A[ms], e.a), b: pt(B[M], e.b), via, l: e.l, k: e.k, chg: e.chg, label: down ? { x: side + 8, y: at + 4, anchor: 'start' } : { x: at, y: side - 8, anchor: 'middle' } });
    }
    const far = Math.max(...nodes.map(n => n[C] + n[cs]));
    around.forEach((e, i) => {   // closes a loop, or links two boxes of the same rank: around the outside
      const A = by.get(e.from), B = by.get(e.to), lane = 26 + 20 * i;
      E.push(down ? { a: `${e.from}.r`, b: `${e.to}.r`, via: [[far + lane, A.y + A.h / 2], [far + lane, B.y + B.h / 2]], l: e.l, k: e.k, chg: e.chg }
        : { a: `${e.from}.t`, b: `${e.to}.t`, via: [[A.x + A.w / 2, c0 - lane], [B.x + B.w / 2, c0 - lane]], l: e.l, k: e.k, chg: e.chg });
    });
    return { P, E, w: Math.max(...nodes.map(n => n.x + n.w)) + 16 + (down && around.length ? 80 + 20 * around.length : 0), h: Math.max(...nodes.map(n => n.y + n.h)) + 16, dy: 0 };
  }

  /* who calls whom, in order: one lifeline per actor, one horizontal message per call */
  function sequence(spec) {
    const actors = (spec.actors || []).filter(a => a && a.id != null).slice(0, 6), msgs = (spec.messages || []).slice(0, 14), P = {}, E = [];
    const len = msgs.length * 40 + 30, tall = actors.some(a => a.sub);
    actors.forEach((a, i) => { P[String(a.id)] = { id: String(a.id), k: 'life', l: txt(a.label, 26), s: txt(a.sub, 28), x: 16 + i * 236, y: 12, w: 196, h: tall ? 58 : 46, len }; });
    msgs.forEach((m, i) => { if (P[String(m.from)] && P[String(m.to)] && m.from !== m.to) E.push({ a: String(m.from), b: String(m.to), y: 108 + i * 40, l: txt(m.label, 30), k: EDGES.has(m.k) ? m.k : '', chg: SIGN[m.chg] ? m.chg : '' }); });
    return { P, E, w: 16 + actors.length * 236 - 24, h: 96 + len, dy: 0 };
  }

  function draw(spec) {
    const L = spec && spec.type === 'sequence' ? sequence(spec) : flow(spec || {});
    if (!Object.keys(L.P).length) throw new Error('empty figure');
    const el = document.createElement('div'); el.className = 'askfig'; el.style.width = L.w + 'px'; el.style.height = L.h + L.dy + 'px';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 ${-L.dy} ${L.w} ${L.h + L.dy}`); svg.setAttribute('width', L.w); svg.setAttribute('height', L.h + L.dy);
    svg.innerHTML = '<defs><marker id="ahf" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse"><path d="M0 0.8 L9.5 5 L0 9.2 Z" fill="context-stroke"/></marker></defs>';
    el.append(svg);
    for (const p of Object.values(L.P)) {
      const n = document.createElement('div'); n.className = `n on k-${p.k}${p.st ? ' s-' + p.st : ''}${p.chg ? ' c-' + p.chg : ''}`;
      Object.assign(n.style, { left: p.x + 'px', top: p.y + L.dy + 'px', width: p.w + 'px', height: p.h + 'px', transition: 'none' });
      if (p.len) n.style.setProperty('--len', p.len + 'px');
      const nl = document.createElement('div'), ns = document.createElement('div'), mark = document.createElement('i');
      nl.className = 'nl'; nl.textContent = p.l; ns.className = 'ns'; ns.textContent = p.s || ''; mark.className = 'chg'; mark.textContent = SIGN[p.chg] || '';
      n.append(nl, ns, mark); el.append(n);
    }
    el._finish = () => {   // arrow labels need the path in the document to be measured
      for (const e of L.E) {
        const g = document.createElementNS(NS, 'g'); g.setAttribute('class', `e on k-${e.k || 'call'}${e.chg ? ' c-' + e.chg : ''}`);
        const ln = document.createElementNS(NS, 'path'), t = document.createElementNS(NS, 'text');
        ln.setAttribute('class', 'ln'); ln.setAttribute('d', WALK.route(e, L.P)); ln.setAttribute('marker-end', 'url(#ahf)'); ln.style.transition = 'none';
        if (e.k !== 'async' && e.chg !== 'del') ln.setAttribute('pathLength', '1');
        g.append(ln); svg.append(g);
        if (e.l) { const at = e.label || (pt => ({ x: pt.x, y: pt.y - 8, anchor: 'middle' }))(ln.getPointAtLength(ln.getTotalLength() * .5)); t.textContent = e.l; t.setAttribute('x', at.x); t.setAttribute('y', at.y); t.setAttribute('text-anchor', at.anchor); t.style.transition = 'none'; g.append(t); }
      }
    };
    return { el, w: L.w, h: L.h + L.dy };
  }
  window.ASKFIG = { draw };
})();
