/* Walkthrough engine. State at step k of a chapter is a pure fold of steps 0..k, so ← rewinds by recomputing.
   Nodes are HTML boxes keyed by a global id (the same box moves when a later chapter places it elsewhere);
   edges are SVG paths routed from node geometry.
   Nothing about the code references is shown to the reader. They stay on the elements as data attributes
   (data-id, data-step = step that introduced the element, data-refs = that step's file:lines) and on the
   caption (data-step, data-refs), and in walkthrough.json next to the page. */
(() => {
  const D = window.DOC, DEAD = new Set(window.DEAD_LINKS || []);
  const $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const stage = $('#stage'), nodesEl = $('#nodes'), elayer = $('#elayer'), fx = $('#fx');
  const capText = $('#captext'), capMeta = $('#capmeta'), rail = $('#rail'), runPanel = $('#run');
  const CH = D.chapters;
  let ci = 0, si = 0, run = 0;
  const nodeEls = new Map(), edgeEls = new Map();
  const words = s => (s || '').split(/\s+/).filter(Boolean);
  /* which step introduced each element, per chapter: 'chapterId:elementId' → { step: '3.5', refs: 'a.ts:1-9 b.ts:4' } */
  const intro = {};
  CH.forEach((ch, c) => ch.steps.forEach((st, s) => { for (const id of words(st.show)) intro[ch.id + ':' + id] ??= { step: `${c + 1}.${s + 1}`, refs: (st.r || []).join(' ') }; }));
  const tag = (el, ch, id) => { const t = intro[ch.id + ':' + id]; el.dataset.id = id; el.dataset.step = t ? t.step : ''; el.dataset.refs = t ? t.refs : ''; };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const SIGN = { new: '+', mod: '~', del: '−' };   // change marks (impact walkthroughs): added, changed, removed

  /* ── scale the 1600×900 stage to the window ── */
  let reserved = 0;   // px kept free on the right (the chat panel, when the page is served with one)
  function fit() {
    const room = innerWidth - reserved, s = Math.min(room / 1600, innerHeight / 900);
    stage.style.transform = `translate(${(room - 1600 * s) / 2}px,${(innerHeight - 900 * s) / 2}px) scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  /* ── fold ── */
  function stateAt(ch, k) {
    const vis = new Set(), props = {};
    for (const id in ch.nodes) props[id] = { ...ch.nodes[id] };
    const eprops = {};
    for (const id in ch.edges) eprops[id] = { ...ch.edges[id] };
    let last = null;
    for (let i = 0; i <= k; i++) {
      const st = ch.steps[i]; last = st;
      for (const id of words(st.show)) vis.add(id);
      for (const id of words(st.hide)) vis.delete(id);
      for (const id in (st.set || {})) {
        const tgt = props[id] ? props : eprops;
        if (!tgt[id]) { console.warn('set: unknown id', ch.id, i, id); continue; }
        Object.assign(tgt[id], st.set[id]);
      }
    }
    for (const id of vis) if (!props[id] && !eprops[id]) console.warn('show: unknown id', ch.id, id);
    const hush = new Set(words(last.quiet === true || last.known ? last.show : last.quiet));   // known: the picture the reader already has (impact walkthroughs)   // quiet: true, or the ids to show without the "new" highlight
    const fresh = new Set(words(last.show).filter(id => !hush.has(id)));
    const focus = new Set([...fresh, ...words(last.focus), ...Object.keys(last.set || {})]);
    /* resolve token anchors */
    for (const id in props) {
      const p = props[id];
      if (p.k === 'tok') {
        if (p.w == null) p.w = Math.round(26 + 7.9 * String(p.l).length);
        if (p.h == null) p.h = 28;
        if (p.at) {
          const t = props[p.at];
          if (t) { p.x = t.x + t.w / 2 - p.w / 2 + (p.dx || 0); p.y = t.y + t.h / 2 - p.h / 2 + (p.dy || 0); }
        }
      }
    }
    return { vis, props, eprops, fresh, focus, all: !!last.all || !!last.known };
  }

  /* ── nodes ── */
  function nodeEl(id) {
    let el = nodeEls.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'n';
      el.innerHTML = '<i class="fill"></i><i class="mark"></i><div class="nl"></div><div class="ns"></div><i class="chg"></i>';
      el.addEventListener('click', () => { if (el.dataset.href) location.href = el.dataset.href; });
      nodesEl.append(el); nodeEls.set(id, el);
    }
    return el;
  }
  function renderNodes(ch, S) {
    const seen = new Set();
    for (const id in S.props) {
      const p = S.props[id], el = nodeEl(id); seen.add(id);
      const on = S.vis.has(id), was = el.classList.contains('on');
      if (!was) el.style.transition = 'none';
      el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.width = p.w + 'px'; el.style.height = p.h + 'px';
      if (p.len != null) el.style.setProperty('--len', p.len + 'px');
      if (p.fill != null) el.style.setProperty('--fill', p.fill + '%');
      if (p.bar) el.style.setProperty('--bar', p.bar); else el.style.removeProperty('--bar');
      if (p.hue) el.style.setProperty('--hue', p.hue);
      el.children[4].textContent = SIGN[p.chg] || '';
      if (p.mark != null) { el.style.setProperty('--mark', p.mark + '%'); el.style.setProperty('--markshow', '1'); } else el.style.setProperty('--markshow', '0');
      const nl = el.children[2], ns = el.children[3];
      if (nl.innerHTML !== (p.l || '')) nl.innerHTML = p.l || '';
      if (ns.innerHTML !== (p.s || '')) ns.innerHTML = p.s || '';
      tag(el, ch, id);
      const href = p.href && !DEAD.has(p.href) ? p.href : '';
      el.dataset.href = href;
      const dim = on && !S.all && !S.focus.has(id) && p.k !== 'lane' && p.k !== 'grp' && !p.keep;
      el.className = `n k-${p.k || 'box'}${p.st ? ' s-' + p.st : ''}${SIGN[p.chg] ? ' c-' + p.chg : ''}${dim ? ' dim' : ''}${S.fresh.has(id) && p.k !== 'tok' ? ' new' : ''}${href ? ' link' : ''}`;
      if (!was) { void el.offsetWidth; el.style.transition = ''; }
      el.classList.toggle('on', on);
    }
    for (const [id, el] of nodeEls) if (!seen.has(id)) el.classList.remove('on');
  }

  /* ── edges ── */
  function anchor(spec, P) {
    if (Array.isArray(spec)) return { x: spec[0], y: spec[1], side: '' };
    const [id, side = 'c', ...pct] = spec.split('.'), f = pct.length ? pct.join('.') : null;   // 'box.r.82.6' = 82.6 % down the right side
    const p = P[id]; if (!p) { console.warn('edge anchor: unknown node', spec); return { x: 0, y: 0, side: '' }; }
    const fr = f == null ? .5 : +f / 100;
    if (side === 'l') return { x: p.x, y: p.y + p.h * fr, side };
    if (side === 'r') return { x: p.x + p.w, y: p.y + p.h * fr, side };
    if (side === 't') return { x: p.x + p.w * fr, y: p.y, side };
    if (side === 'b') return { x: p.x + p.w * fr, y: p.y + p.h, side };
    return { x: p.x + p.w / 2, y: p.y + p.h / 2, side: '' };
  }
  function rounded(pts, r = 9) {
    let d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
      const q = Math.min(r, l1 / 2, l2 / 2);
      if (q < 1) { d += `L${b.x} ${b.y}`; continue; }
      const p1 = { x: b.x - (b.x - a.x) / l1 * q, y: b.y - (b.y - a.y) / l1 * q };
      const p2 = { x: b.x + (c.x - b.x) / l2 * q, y: b.y + (c.y - b.y) / l2 * q };
      d += `L${p1.x} ${p1.y}Q${b.x} ${b.y} ${p2.x} ${p2.y}`;
    }
    const z = pts[pts.length - 1];
    return d + `L${z.x} ${z.y}`;
  }
  function route(e, P) {
    const A = anchor(e.a, P), B = anchor(e.b, P);
    if (e.y != null) return `M${A.x} ${e.y}L${B.x + (B.x > A.x ? -4 : 4)} ${e.y}`;
    const H = s => s === 'l' || s === 'r';
    let pts;
    if (e.via) pts = [A, ...e.via.map(v => ({ x: v[0], y: v[1] })), B];
    else if (H(A.side) && H(B.side)) {
      if (Math.abs(A.y - B.y) < 1.5) pts = [A, B];
      else { const mx = e.mx ?? (A.x + B.x) / 2; pts = [A, { x: mx, y: A.y }, { x: mx, y: B.y }, B]; }
    } else if (!H(A.side) && !H(B.side) && A.side && B.side) {
      if (Math.abs(A.x - B.x) < 1.5) pts = [A, B];
      else { const my = e.my ?? (A.y + B.y) / 2; pts = [A, { x: A.x, y: my }, { x: B.x, y: my }, B]; }
    } else if (H(A.side)) pts = [A, { x: B.x, y: A.y }, B];
    else pts = [A, { x: A.x, y: B.y }, B];
    return rounded(pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > .5));   // a zero-length last segment would turn the arrowhead
  }
  function edgeEl(key) {
    let g = edgeEls.get(key);
    if (!g) {
      g = document.createElementNS(NS, 'g');
      g.innerHTML = '<path class="ln" pathLength="1" marker-end="url(#ah)"/><text text-anchor="middle"></text><path class="hit"/>';
      elayer.append(g); edgeEls.set(key, g);
    }
    return g;
  }
  function renderEdges(ch, S) {
    const seen = new Set();
    for (const id in S.eprops) {
      const e = S.eprops[id], key = ch.id + ':' + id, g = edgeEl(key); seen.add(key);
      const d = route(e, S.props);
      const [ln, tx] = g.children;
      ln.setAttribute('d', d); g.children[2].setAttribute('d', d);
      if (e.k === 'async' || e.chg === 'del') ln.removeAttribute('pathLength'); else ln.setAttribute('pathLength', '1');
      if (e.noarrow) ln.removeAttribute('marker-end'); else ln.setAttribute('marker-end', 'url(#ah)');
      if (tx.textContent !== (e.l || '')) tx.textContent = e.l || '';
      if (e.l) {
        const L = ln.getTotalLength(), pt = ln.getPointAtLength(L * (e.lp ?? .5));
        tx.setAttribute('x', pt.x + (e.lx || 0)); tx.setAttribute('y', pt.y - 8 + (e.ly || 0));
        tx.setAttribute('text-anchor', e.la || 'middle');
      }
      const on = S.vis.has(id);
      tag(g, ch, id);
      const dim = on && !S.all && !S.focus.has(id);
      g.setAttribute('class', `e k-${e.k || 'call'}${SIGN[e.chg] ? ' c-' + e.chg : ''}${on ? ' on' : ''}${dim ? ' dim' : ''}${S.fresh.has(id) ? ' new' : ''}${e.hot ? ' hot' : ''}`);
    }
    for (const [key, g] of edgeEls) if (!seen.has(key)) g.setAttribute('class', 'e');
  }

  /* ── one-shot motion for the current step ── */
  function pulse(pathEl, { dur = 1100, delay = 0, r = 6, color = '#0071e3', rev = false } = {}, id) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', r); c.setAttribute('fill', color); c.setAttribute('opacity', 0);
    fx.append(c);
    const L = pathEl.getTotalLength();
    const t0 = performance.now() + delay;
    const frame = now => {
      if (id !== run) return c.remove();
      const k = (now - t0) / dur;
      if (k < 0) return requestAnimationFrame(frame);
      if (k >= 1) return c.remove();
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const pt = pathEl.getPointAtLength((rev ? 1 - e : e) * L);
      c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y);
      c.setAttribute('opacity', Math.min(1, k * 8, (1 - k) * 8));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  function playFx(ch, st) {
    const id = ++run;
    fx.replaceChildren();
    for (const f of (st.fx || [])) {
      const [kind, target, opt = {}] = f;
      if (kind === 'pulse' || kind === 'stream') {
        const g = edgeEls.get(ch.id + ':' + target); if (!g) { console.warn('fx: unknown edge', target); continue; }
        const n = kind === 'stream' ? (opt.n || 6) : (opt.n || 1);
        for (let i = 0; i < n; i++) pulse(g.children[0], { delay: 500 + (opt.delay || 0) + i * (kind === 'stream' ? 230 : 600), r: kind === 'stream' ? 4.5 : 6, dur: opt.dur || 1100, color: opt.color, rev: opt.rev }, id);
      } else if (kind === 'flash') {
        const el = nodeEls.get(target); if (!el) continue;
        setTimeout(() => { if (id === run) el.animate([{ boxShadow: '0 0 0 0 rgba(0,113,227,.55)' }, { boxShadow: '0 0 0 16px rgba(0,113,227,0)' }], { duration: 900, iterations: opt.n || 2 }); }, 350 + (opt.delay || 0));
      } else if (kind === 'shake') {
        const el = nodeEls.get(target); if (!el) continue;
        setTimeout(() => { if (id === run) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 420 }); }, 700 + (opt.delay || 0));
      }
    }
  }

  /* ── rail, caption, hash ── */
  function buildRail() {
    rail.innerHTML = CH.map((c, i) => `<button data-c="${i}" title="${esc(c.title)}"><b>${i + 1}</b><span>${esc(c.short || c.title)}</span></button>`).join('') + '<div id="ticks"></div>';
    rail.addEventListener('click', e => {
      const b = e.target.closest('button'); if (b) return go(+b.dataset.c, 0);
      const t = e.target.closest('i'); if (t) go(ci, +t.dataset.s);
    });
  }
  function renderChrome(S) {
    const ch = CH[ci], st = ch.steps[si];
    const marked = S && [...S.vis].some(id => SIGN[(S.props[id] || S.eprops[id] || {}).chg]);
    nodesEl.classList.toggle('marked', !!marked);   // on the map, areas the change does not reach step back as soon as one is marked
    [...rail.querySelectorAll('button')].forEach((b, i) => b.className = i === ci ? 'now' : i < ci ? 'done' : '');
    $('#ticks').innerHTML = ch.steps.map((_, i) => `<i data-s="${i}" class="${i === si ? 'now' : i < si ? 'done' : ''}"></i>`).join('');
    const before = CH.slice(0, ci).reduce((n, c) => n + c.steps.length, 0), total = CH.reduce((n, c) => n + c.steps.length, 0);
    /* a chapter that uses states as categories names them: legend: { ok: 'covered', wait: 'open', err: 'conflict' } */
    const SIGNS = { ok: '✓', wait: '?', err: '!' }, key = ch.legend ? `<span class="legend">${Object.entries(ch.legend).map(([k, t]) => `<i class="s-${esc(k)}">${SIGNS[k] || ''}</i>${esc(t)}`).join(' ')}</span>` : '';
    capMeta.innerHTML = `<span><b>${ci + 1}</b> · ${esc(ch.title)}</span><span>step ${si + 1}/${ch.steps.length}</span><span class="sp"></span>${key}${marked ? '<span class="legend"><i class="c-new">+</i>added <i class="c-mod">~</i>changed <i class="c-del">−</i>removed</span>' : ''}<span>${before + si + 1} of ${total}</span>`;
    capText.dataset.step = `${ci + 1}.${si + 1}`; capText.dataset.refs = (st.r || []).join(' ');
    if (capText.dataset.k !== ci + '.' + si) {
      capText.dataset.k = ci + '.' + si;
      capText.style.opacity = 0;
      setTimeout(() => { capText.innerHTML = CH[ci].steps[si].cap; capText.style.opacity = 1; }, 170);
    }
  }
  function writeHash() {
    if (location.href.startsWith('about:srcdoc')) return;  // the host owns an inline frame's URL
    const h = `#${ci + 1}.${si + 1}`;
    if (location.hash !== h) history.replaceState(null, '', h);
  }
  function readHash() {
    const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash);
    if (!m) return false;
    const c = Math.min(CH.length, Math.max(1, +m[1])) - 1;
    const s = Math.min(CH[c].steps.length, Math.max(1, +(m[2] || 1))) - 1;
    ci = c; si = s; return true;
  }

  function render(motion = true) {
    const ch = CH[ci], S = stateAt(ch, si);
    renderNodes(ch, S); renderEdges(ch, S); renderChrome(S);
    if (motion) playFx(ch, ch.steps[si]);
    document.dispatchEvent(new CustomEvent('walk:step'));
  }
  function go(c, s) {
    if (c < 0 || c >= CH.length) return;
    s = Math.max(0, Math.min(CH[c].steps.length - 1, s));
    ci = c; si = s;
    render(); writeHash();
  }
  const next = () => si + 1 < CH[ci].steps.length ? go(ci, si + 1) : go(ci + 1, 0);
  const prev = () => si > 0 ? go(ci, si - 1) : ci > 0 ? go(ci - 1, CH[ci - 1].steps.length - 1) : null;

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key;
    if (runPanel.classList.contains('on')) { runPanel.classList.remove('on'); if (k === 'i' || k === 'I' || k === '?' || k === 'Escape') return; }
    if (k === ' ' || k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); prev(); }
    else if (k === 'ArrowDown') { e.preventDefault(); go(ci + 1, 0); }
    else if (k === 'ArrowUp') { e.preventDefault(); si > 0 ? go(ci, 0) : go(ci - 1, 0); }
    else if (k === 'Home') go(0, 0);
    else if (k === 'End') go(CH.length - 1, CH[CH.length - 1].steps.length - 1);
    else if (k === 'i' || k === 'I' || k === '?') runPanel.classList.add('on');
    else if (k === 'r' || k === 'R') playFx(CH[ci], CH[ci].steps[si]);
  });
  // What the run that built this page took, from run.js (written by build.mjs and usage.mjs end).
  const runRows = r => {
    if (!r) return [['No run recorded', 'built without usage.mjs start and end']];
    const n = v => Number(v || 0).toLocaleString('en-US'), t = r.tokens;
    const time = r.minutes < 1 ? Math.round(r.minutes * 60) + ' s' : r.minutes < 60 ? Math.round(r.minutes) + ' min'
      : `${Math.floor(r.minutes / 60)} h ${String(Math.round(r.minutes % 60)).padStart(2, '0')} min`;
    return [
      ...(t ? [['Total tokens', n(t.total)], ['Input', n(t.input)], ['Output', n(t.output)], ['Cache read', n(t.cacheRead)], ['Cache write', n(t.cacheWrite)]]
        : [['Tokens', 'unknown' + (r.why ? ': ' + r.why : '')]]),
      ['Time to generate', time],
      ...(t ? [['Sub-agents', n(r.subagents)]] : []),
      ['Agent', r.host || 'unknown'],
      ['Finished', r.ended ? r.ended.slice(0, 16).replace('T', ' ') + ' UTC' : 'unknown'],
    ];
  };
  $('#runtable').innerHTML = runRows(window.RUN).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="val">${esc(v)}</td></tr>`).join('');
  $('#runbtn').onclick = () => runPanel.classList.toggle('on');
  runPanel.onclick = () => runPanel.classList.remove('on');
  addEventListener('hashchange', () => { if (readHash()) render(); });

  buildRail();
  readHash();
  render(); writeHash();
  window.WALK = { go, next, prev, state: () => ({ ci, si, chapters: CH.length, steps: CH.map(c => c.steps.length) }),
    route, reserve(px) { reserved = px; fit(); } };
})();
