// Runs inside the page (injected by audit.mjs). Returns { steps, rewind[], overlaps[], overflow[] }.
(async () => {
  const CH = window.DOC.chapters, out = { steps: 0, rewind: [], overlaps: [], overflow: [] };
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const sig = () => JSON.stringify([...document.querySelectorAll('#nodes .n.on')].map(e => [e.style.left, e.style.top, e.style.width, e.style.height, e.className, e.textContent, e.dataset.refs]).sort())
    + '|' + [...document.querySelectorAll('#elayer .e.on')].map(e => e.getAttribute('class') + e.dataset.id).sort().join(',')
    + '|' + CH[WALK.state().ci].steps[WALK.state().si].cap + '|' + location.hash;
  // rewind: four ways to reach each step must give the same picture
  const ids = [], direct = [];
  for (let c = 0; c < CH.length; c++) for (let s = 0; s < CH[c].steps.length; s++) { WALK.go(c, s); ids.push(`${c + 1}.${s + 1}`); direct.push(sig()); }
  out.steps = ids.length;
  WALK.go(0, 0); const fwd = [sig()]; for (let i = 1; i < ids.length; i++) { WALK.next(); fwd.push(sig()); }
  const back = []; back[ids.length - 1] = sig(); for (let i = ids.length - 2; i >= 0; i--) { WALK.prev(); back[i] = sig(); }
  const link = [];
  for (let i = ids.length - 1; i >= 0; i -= 1) { location.hash = '#' + ids[i]; await new Promise(r => setTimeout(r, 0)); await frame(); link[i] = sig(); }
  for (let i = 0; i < ids.length; i++) for (const [how, got] of [['forward', fwd], ['backward', back], ['deep link', link]]) if (got[i] !== direct[i]) out.rewind.push(`${ids[i]} differs when reached ${how}`);

  // layout, with transitions off so geometry is final
  const st = document.createElement('style'); st.textContent = '*{transition:none !important;animation:none !important}'; document.head.append(st);
  const hit = (a, b, m = 0) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
  const kind = n => (n.className.match(/k-(\w+)/) || [])[1];
  const name = n => `"${n.textContent.trim().slice(0, 24)}"`;
  const fig = document.querySelector('#fig'), capBox = document.querySelector('#cap'), cap = document.querySelector('#captext');
  for (let c = 0; c < CH.length; c++) for (let s = 0; s < CH[c].steps.length; s++) {
    WALK.go(c, s); await frame(); await new Promise(r => setTimeout(r, 200)); cap.style.opacity = 1;
    const id = `${c + 1}.${s + 1}`, F = fig.getBoundingClientRect();
    const solid = [...document.querySelectorAll('#nodes .n.on')].filter(n => !/k-(lane|solid|grp)/.test(n.className));
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++)
      if ((kind(solid[i]) === 'tok') === (kind(solid[j]) === 'tok')   // a token sitting on a box is intended
        && hit(solid[i].getBoundingClientRect(), solid[j].getBoundingClientRect(), 2)) out.overlaps.push(`${id} box over box: ${name(solid[i])} / ${name(solid[j])}`);
    const labels = [...document.querySelectorAll('#elayer .e.on text')].filter(t => t.textContent.trim());
    for (const t of labels) {
      const rt = t.getBoundingClientRect();
      for (const n of solid) if (hit(rt, n.getBoundingClientRect(), 3)) out.overlaps.push(`${id} arrow label over box: "${t.textContent}" / ${name(n)}`);
      for (const u of labels) if (t.textContent < u.textContent && hit(rt, u.getBoundingClientRect(), 2)) out.overlaps.push(`${id} arrow labels collide: "${t.textContent}" / "${u.textContent}"`);
      if (rt.left < F.left || rt.right > F.right || rt.top < F.top || rt.bottom > F.bottom) out.overflow.push(`${id} arrow label outside the figure: "${t.textContent}"`);
    }
    for (const n of solid) {
      const rn = n.getBoundingClientRect();
      if (kind(n) !== 'note') for (const ch of n.querySelectorAll('.nl,.ns')) { const rc = ch.getBoundingClientRect(); if (ch.textContent && rc.width && (rc.left < rn.left - 1.5 || rc.right > rn.right + 1.5 || rc.top < rn.top - 1.5 || rc.bottom > rn.bottom + 1.5)) out.overflow.push(`${id} text does not fit its box: ${name(n)}`); }
      if (rn.left < F.left - 1 || rn.right > F.right + 1 || rn.top < F.top - 1 || rn.bottom > F.bottom + 1) out.overflow.push(`${id} box outside the figure: ${name(n)}`);
    }
    const C = capBox.getBoundingClientRect(), k = C.height / 178;
    if (cap.getBoundingClientRect().bottom > C.bottom - 26 * k) out.overflow.push(`${id} caption too tall for its area`);
  }
  st.remove(); WALK.go(0, 0);
  return out;
})()
