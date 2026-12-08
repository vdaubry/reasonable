/* Helpers for the chapter files. Coordinates are in the 1600×664 figure space.
   Load order in the page: helpers.js, content/*.js (alphabetical), engine.js. */
(() => {
  const n = k => (x, y, w, h, l, s, o) => ({ k, x, y, w, h, l, s, ...o });
  window.DOC = { meta: {}, chapters: [] };
  window.H = {
    box: n('box'), ext: n('ext'), mod: n('mod'), store: n('store'), lane: n('lane'), solid: n('solid'), guard: n('guard'), exit: n('exit'),
    state: n('state'), slot: n('slot'), note: n('note'), code: n('code'), layer: n('layer'), life: n('life'), act: n('act'), bar: n('bar'),
    tok: (l, at, o) => ({ k: 'tok', l, at, ...o }),
    E: (a, b, l, o) => ({ a, b, l, ...o }),
    meta(m) { Object.assign(window.DOC.meta, m); },
    add(ch) { window.DOC.chapters.push(ch); },
  };
})();
