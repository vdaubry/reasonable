/* The chat beside a walkthrough. Click a box, an arrow or the caption: a panel opens on the right, already knowing
   the walkthrough, the step on screen and the element clicked. The page sends only those three and the question;
   the server (scripts/serve.mjs) reads the rest from the walkthrough itself.
   An answer is text. When the answer is a structure, the model adds a figure (fig.js) that opens over the stage. */
(() => {
  const D = window.DOC, CH = D.chapters, $ = s => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const plain = html => { const d = document.createElement('div'); d.innerHTML = html || ''; return d.textContent.replace(/\s+/g, ' ').trim(); };
  const impact = !!D.meta.base;
  let open = false, picked = null, session = '', busy = null, over = null;

  /* ── the panel ── */
  const panel = el('aside', 'ask'); panel.id = 'ask';
  panel.innerHTML = '<header><div class="where"><span class="crumb"></span><b class="what"></b></div><button class="x" title="Close (Esc)">×</button></header><div class="thread"></div><div class="chips"></div><form><textarea rows="2" maxlength="2000"></textarea><button type="submit" title="Send (Enter)">↑</button></form>';
  document.body.append(panel);
  const thread = panel.querySelector('.thread'), chips = panel.querySelector('.chips'), input = panel.querySelector('textarea'), form = panel.querySelector('form');
  $('#keys').insertAdjacentHTML('beforeend', ' &nbsp; <b class="askhint">click anything to ask</b>');
  document.body.classList.add('askable');

  const here = () => { const s = WALK.state(); return { step: `${s.ci + 1}.${s.si + 1}`, ch: CH[s.ci] }; };
  const props = id => { const { ch } = here(); return ch.nodes[id] || (ch.edges || {})[id]; };
  const endName = a => Array.isArray(a) ? '' : plain((here().ch.nodes[a.split('.')[0]] || {}).l) || a.split('.')[0];
  function label(id) {
    const { ch } = here(), p = props(id); if (!p) return '';
    if ((ch.edges || {})[id]) return plain(p.l) ? `“${plain(p.l)}”` : endName(p.a) ? `${endName(p.a)} → ${endName(p.b)}` : `arrow to ${endName(p.b)}`;
    const area = p.k === 'area' && window.MAP && window.MAP.groups.flatMap(g => g.areas).find(a => 'a-' + a.id === id);   // a small area on the map carries no label
    return plain(p.l) || (area ? area.title : id);
  }
  const SUGGEST = {   // a question that fits what was clicked: a part of the system does something; an example value, a note or a state shows something
    node: ['What does it do, exactly?', 'Who calls it, and when?', 'What happens when it fails?'],
    shown: ['What does this show, exactly?', 'Where does it come from in the code?', 'When would it look different?'],
    edge: ['What travels on this arrow?', 'What triggers it?', 'What if it never arrives?'],
    step: ['Explain this step another way', 'What is the one thing to remember here?', 'Show me the full path as a figure'],
    changed: ['What exactly changes here?', 'How was it before?', 'What could this break?'],
    area: ['What changes in this area?', 'Which files carry the change?', 'What depends on this area?'],
  };
  const PARTS = ['box', 'mod', 'ext', 'store', 'solid', 'lane', 'guard', 'life'];
  function header() {
    const { step, ch } = here(), p = picked && props(picked);
    if (picked && (!p || !document.querySelector(`[data-id="${CSS.escape(picked)}"].on`))) picked = null;   // the element left the screen with the step
    panel.querySelector('.crumb').textContent = `${D.meta.title} › ${ch.short || ch.title} › step ${step}`;
    panel.querySelector('.what').textContent = picked ? label(picked) : 'This step';
    document.querySelectorAll('.asked').forEach(e => e.classList.remove('asked'));
    const drawn = picked && document.querySelector(`[data-id="${CSS.escape(picked)}"].on`);
    if (drawn) drawn.classList.add('asked');
    const marked = impact && drawn && /(^| )c-(new|mod|del)( |$)/.test(drawn.getAttribute('class'));   // as drawn at this step: a step can mark what the chapter declared unmarked
    const kind = !picked ? 'step' : p.k === 'area' ? 'area' : marked ? 'changed' : (ch.edges || {})[picked] ? 'edge' : PARTS.includes(p.k || 'box') ? 'node' : 'shown';
    chips.replaceChildren(...SUGGEST[kind].map(t => { const b = el('button', '', t); b.type = 'button'; b.onclick = () => ask(t); return b; }));
    input.placeholder = picked ? `Ask about ${label(picked)}…` : 'Ask about this step…';
  }
  function show(id) {
    picked = id || null;
    if (!open) { open = true; document.body.classList.add('asking'); WALK.reserve(panel.offsetWidth); }
    header(); input.focus({ preventScroll: true });
  }
  function hide() {
    if (over) return closeFigure();
    open = false; picked = null; document.body.classList.remove('asking'); WALK.reserve(0);
    document.querySelectorAll('.asked').forEach(e => e.classList.remove('asked')); input.blur();
  }

  /* ── what can be clicked ── */
  $('#nodes').addEventListener('click', e => { const n = e.target.closest('.n.on'); if (n && !n.classList.contains('link') && !n.classList.contains('k-tok')) show(n.dataset.id); });
  $('#elayer').addEventListener('click', e => { const g = e.target.closest('.e.on'); if (g) show(g.dataset.id); });
  $('#captext').addEventListener('click', e => { if (!e.target.closest('a')) show(null); });
  panel.querySelector('.x').onclick = () => { closeFigure(); hide(); };
  document.addEventListener('walk:step', () => { if (open) header(); });
  addEventListener('resize', () => { if (open) WALK.reserve(panel.offsetWidth); if (over) placeFigure(); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && (open || over)) { e.stopPropagation(); hide(); }
    else if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); show(picked); }
  }, true);
  panel.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });   // typing here never moves the walkthrough
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', e => { e.preventDefault(); if (busy) return busy.abort(); ask(input.value); });

  /* ── an answer: markdown-light, links to the screen, sources, one figure ── */
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function inline(s) {
    return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\[([^\]]+)\]\((el|step):([\w.:-]+)\)/g, (_, t, k, v) => `<a href="#" data-${k}="${v}">${t}</a>`).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  }
  function split(text, final) {
    let figure = null, rest = text;
    const m = /```figure\s*([\s\S]*?)```/.exec(text), half = !m && /```/.exec(text);
    if (m) { rest = text.replace(m[0], ''); try { figure = JSON.parse(m[1]); } catch { figure = null; } }
    else if (half) rest = text.slice(0, half.index);   // a figure is being written: its JSON is not for reading
    let sources = [];
    rest = rest.replace(/\n?\s*\**Sources?:?\**:?\s*(.+)\s*$/i, (_, s) => { sources = s.split(/,\s*|\s+·\s+/).map(x => x.replace(/[`*.]+$|^[`*]+/g, '').trim()).filter(Boolean).slice(0, 5); return ''; });
    return { rest: rest.trim(), figure, drawing: !!half && !final, sources };
  }
  function prose(md) {
    const out = [];
    for (const block of md.split(/\n{2,}/)) {
      const lines = block.split('\n').filter(l => l.trim());
      if (!lines.length) continue;
      if (lines.every(l => /^\s*([-*]|\d+\.)\s+/.test(l))) out.push(`<ul>${lines.map(l => `<li>${inline(l.replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`).join('')}</ul>`);
      else out.push(`<p>${inline(lines.join(' ').replace(/^#+\s*/, ''))}</p>`);
    }
    return out.join('');
  }
  function flash(id) {
    const e = document.querySelector(`#nodes [data-id="${CSS.escape(id)}"].on, #elayer [data-id="${CSS.escape(id)}"].on`); if (!e) return;
    e.classList.remove('pointed'); void e.getBoundingClientRect(); e.classList.add('pointed'); setTimeout(() => e.classList.remove('pointed'), 1600);
  }
  thread.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return; e.preventDefault();
    if (a.dataset.el) { closeFigure(); flash(a.dataset.el); }
    else if (a.dataset.step) { const [c, s] = a.dataset.step.split('.'); closeFigure(); WALK.go(c - 1, (s || 1) - 1); }
  });
  thread.addEventListener('mouseover', e => { const a = e.target.closest('a[data-el]'); if (a && !over) flash(a.dataset.el); });

  /* ── a figure: small in the thread, large over the stage ── */
  function thumb(spec, into) {
    let fig; try { fig = ASKFIG.draw(spec); } catch { return; }
    const card = el('button', 'figcard'); card.type = 'button'; card.title = 'Open the figure';
    const box = el('div', 'figbox'), W = 388, s = Math.min(1, W / fig.w, 240 / fig.h);
    box.style.height = fig.h * s + 'px'; fig.el.style.transform = `translateX(${(W - fig.w * s) / 2}px) scale(${s})`;
    box.append(fig.el); card.append(box, el('span', 'figcap', (spec.title ? String(spec.title).slice(0, 70) + ' · ' : '') + 'open ↗'));
    into.append(card); fig.el._finish();
    card.onclick = () => openFigure(spec);
  }
  function placeFigure() {
    const room = innerWidth - (open ? panel.offsetWidth : 0), fig = over.querySelector('.askfig'), w = +fig.dataset.w, h = +fig.dataset.h;
    over.style.width = room + 'px';
    const s = Math.min(1.5, (room - 96) / w, (innerHeight - 190) / h);
    fig.style.transform = `translate(${(room - w * s) / 2}px, ${Math.max(84, (innerHeight - h * s) / 2)}px) scale(${s})`;
  }
  function openFigure(spec) {
    closeFigure();
    let fig; try { fig = ASKFIG.draw(spec); } catch { return; }
    over = el('div', 'askover'); over.append(el('div', 'overtitle', String(spec.title || '').slice(0, 90)), el('button', 'x', '×'), fig.el, el('div', 'overhint', 'Esc or click outside to go back to the walkthrough'));
    fig.el.dataset.w = fig.w; fig.el.dataset.h = fig.h;
    document.body.append(over); placeFigure(); fig.el._finish();
    over.addEventListener('click', e => { if (!e.target.closest('.askfig .n')) closeFigure(); });
  }
  function closeFigure() { if (over) { over.remove(); over = null; } }

  /* ── ask ── */
  async function ask(text) {
    const question = String(text || '').trim(); if (!question || busy) return;
    if (!open) show(picked);
    const { step } = here(), me = el('div', 'q'), tagline = el('span', 'on', `${picked ? label(picked) + ' · ' : ''}step ${step}`);
    me.append(tagline, el('div', '', question));
    const ans = el('div', 'a'), body = el('div', 'body'), act = el('div', 'act', 'reading the step');
    ans.append(body, act); thread.append(me, ans); thread.scrollTop = thread.scrollHeight;
    input.value = ''; input.blur(); panel.classList.add('busy'); chips.hidden = true;   // focus back to the page: Space keeps walking while the answer arrives
    busy = new AbortController(); const t0 = performance.now();
    let raw = '', final = null;
    const paint = done => {
      const v = split(done ?? raw, done != null);
      body.innerHTML = prose(v.rest);
      if (v.drawing) { act.textContent = 'drawing a figure'; act.hidden = false; }
      if (done != null) {
        if (v.sources.length) { const s = el('div', 'src'); v.sources.forEach(x => s.append(el('code', '', x))); ans.append(s); }
        if (v.figure) { thumb(v.figure, ans); if (innerWidth - panel.offsetWidth > 700) openFigure(v.figure); }
      }
      if (thread.scrollHeight - thread.scrollTop - thread.clientHeight < 160) thread.scrollTop = thread.scrollHeight;
    };
    try {
      const res = await fetch('_chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: busy.signal, body: JSON.stringify({ step, element: picked, question, session }) });
      if (!res.ok) throw new Error(res.status === 404 ? 'This page is not served with a chat (run scripts/serve.mjs).' : `The server answered ${res.status}.`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += value; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
          if (m.t === 'delta') { raw += m.text; if (raw.trim()) act.hidden = true; paint(); }
          else if (m.t === 'turn') { if (raw.trim()) raw = raw.trimEnd() + '\n\n'; }
          else if (m.t === 'tool') { act.hidden = false; act.textContent = m.text; }
          else if (m.t === 'done') { final = m; session = m.session || session; }
          else if (m.t === 'error') throw new Error(m.text);
        }
      }
      if (!final) throw new Error('The answer stopped early.');
      act.remove(); paint(final.text || raw);
      ans.dataset.ms = Math.round(performance.now() - t0); ans.dataset.cost = final.cost ?? '';
      ans.append(el('div', 'meta', `${(ans.dataset.ms / 1000).toFixed(0)} s`));
    } catch (e) {
      act.remove(); if (raw.trim() && e.name === 'AbortError') paint(raw); else body.innerHTML = '';
      ans.append(el('div', 'err', e.name === 'AbortError' ? 'Stopped.' : e.message));
    } finally { busy = null; panel.classList.remove('busy'); chips.hidden = false; thread.scrollTop = thread.scrollHeight; }
  }
  window.ASK = { show, hide, ask, figure: openFigure, state: () => ({ open, picked, busy: !!busy, session, figure: !!over }) };
})();
