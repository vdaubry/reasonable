// Optional adapter for hosts that supply their own sidebar. The port carries diagram state only.
(() => {
  if (parent === window) return;
  function connect(event) {
    if (event.source !== parent || event.data?.type !== 'walk:connect' || event.ports.length !== 1) return;
    removeEventListener('message', connect);
    const port = event.ports[0];
    document.body.classList.add('embedded');
    let picked;
    let restoring = false;
    function select(el) {
      picked?.classList.remove('selected');
      picked = el;
      picked?.classList.add('selected');
      const { ci, si } = WALK.state();
      const chapter = DOC.chapters[ci];
      const step = chapter.steps[si];
      const text = html => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim();
      const edge = picked?.classList.contains('e');
      port.postMessage({
        type: 'walk:selection', step: (ci + 1) + '.' + (si + 1), element: picked?.dataset.id || '',
        kind: picked ? (edge ? 'edge' : 'node') : 'step',
        label: picked?.querySelector(edge ? 'text' : '.nl')?.textContent || '',
        chapter: chapter.title, caption: text(step.cap), refs: step.r || [], commit: DOC.meta.commit,
      });
    }
    function navigate({ step, element }) {
      const match = /^(\d+)\.(\d+)$/.exec(step);
      const ci = match && Number(match[1]) - 1, si = match && Number(match[2]) - 1;
      if (!match || !DOC.chapters[ci]?.steps[si]) return port.postMessage({ type: 'walk:error', reason: 'Unknown step' });
      restoring = true;
      WALK.go(ci, si);
      restoring = false;
      const el = element && document.querySelector('.on[data-id="' + CSS.escape(element) + '"]');
      if (element && !el) return port.postMessage({ type: 'walk:error', reason: 'Element absent at step' });
      select(el || null);
    }
    document.addEventListener('click', event => {
      const el = event.target.closest('#fig .on[data-id], #captext');
      if (!el) return;
      event.preventDefault();
      event.stopPropagation();
      select(el.dataset.id ? el : null);
    }, true);
    document.addEventListener('walk:step', () => { if (!restoring) select(null); });
    port.onmessage = ({ data }) => { if (data?.type === 'walk:navigate') navigate(data); };
    navigate(event.data);
  }
  addEventListener('message', connect);
})();
