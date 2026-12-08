/* Helpers for the chapter files. Coordinates are in the 1600×664 figure space.
   Load order in the page: helpers.js, content/*.js (alphabetical), engine.js. */
(() => {
  const n = k => (x, y, w, h, l, s, o) => ({ k, x, y, w, h, l, s, ...o });
  window.DOC = { meta: {}, chapters: [] };
  const HUES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];   // one per group, as on the map page
  function squarify(items, x, y, w, h) {
    const out = [], scale = w * h / items.reduce((s, i) => s + i.v, 0);
    let rest = items.map(i => ({ ...i, px: i.v * scale }));
    const worst = (row, sum, side) => Math.max(side * side * Math.max(...row.map(r => r.px)) / (sum * sum), sum * sum / (side * side * Math.min(...row.map(r => r.px))));
    while (rest.length) {
      const side = Math.min(w, h); let row = [rest[0]], sum = rest[0].px, i = 1;
      while (i < rest.length && worst([...row, rest[i]], sum + rest[i].px, side) <= worst(row, sum, side)) { row.push(rest[i]); sum += rest[i].px; i++; }
      const thick = sum / side; let off = 0;
      for (const r of row) { const len = r.px / thick; out.push(w >= h ? { ...r, x, y: y + off, w: thick, h: len } : { ...r, x: x + off, y, w: len, h: thick }); off += len; }
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
      rest = rest.slice(i);
    }
    return out;
  }
  /* The project's map as nodes: one `grp` per group ('g-<name>'), one `area` per area ('a-<area id>'), laid out as on
     the map page. For the first chapter of an impact walkthrough. `touched` lists the area ids the change reaches:
     each is given enough room to carry its name and a line of text. Returns { nodes, all } (all = every id, for `show`). */
  function radius({ touched = [], x = 20, y = 10, w = 1560, h = 644 } = {}) {
    const M = window.MAP; if (!M) throw new Error('H.radius needs the measured map: run map.mjs on the output folder first');
    const hot = new Set(touched), round = v => Math.round(v * 10) / 10;
    for (const id of hot) if (!M.groups.some(g => g.areas.some(a => a.id === id))) throw new Error(`H.radius: "${id}" is not an area of the map`);
    const floor = M.groups.reduce((n, g) => n + g.areas.reduce((m, a) => m + a.lines, 0), 0) * .045;
    const wt = a => Math.max(1, hot.has(a.id) ? Math.max(a.lines, floor) : a.lines), by = (a, b) => b.v - a.v, nodes = {};
    const groups = M.groups.map((g, i) => ({ g, hue: HUES[i % HUES.length], v: g.areas.reduce((s, a) => s + wt(a), 0) })).sort(by);
    for (const G of squarify(groups, x, y, w, h)) {
      nodes['g-' + G.g.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')] = { k: 'grp', x: round(G.x + 2), y: round(G.y + 2), w: round(G.w - 4), h: round(G.h - 4), l: G.g.title, hue: G.hue };
      for (const R of squarify(G.g.areas.map(a => ({ a, v: wt(a) })).sort(by), G.x + 8, G.y + 34, G.w - 16, G.h - 42)) {
        const cw = R.w - 4, ch = R.h - 4, fits = R.a.title.length * 7.6 + 18 <= cw && ch >= 26, room = Math.floor((cw - 18) / 6.3);   // characters of the small size that fit
        const cut = R.a.title.slice(0, Math.max(3, room - 1)), word = cut.replace(/\s+\S*$/, '');   // cut between words when that keeps most of it
        const small = R.a.title.length <= room ? R.a.title : (word.length >= cut.length * .6 ? word : cut).replace(/[\s(,:–-]+$/, '') + '…';
        nodes['a-' + R.a.id] = { k: 'area', x: round(R.x + 2), y: round(R.y + 2), w: round(cw), h: round(ch), l: fits ? R.a.title : cw > 60 && ch > 18 ? `<small>${small}</small>` : '', hue: G.hue };
      }
    }
    return { nodes, all: Object.keys(nodes).join(' ') };
  }
  window.H = {
    box: n('box'), ext: n('ext'), mod: n('mod'), store: n('store'), lane: n('lane'), solid: n('solid'), guard: n('guard'), exit: n('exit'),
    state: n('state'), slot: n('slot'), note: n('note'), code: n('code'), layer: n('layer'), row: n('row'), life: n('life'), act: n('act'), bar: n('bar'),
    tok: (l, at, o) => ({ k: 'tok', l, at, ...o }),
    E: (a, b, l, o) => ({ a, b, l, ...o }),
    radius,
    meta(m) { Object.assign(window.DOC.meta, m); },
    add(ch) { window.DOC.chapters.push(ch); },
  };
})();
