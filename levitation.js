(() => {
  const selector = '.levitation-item';
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      target.classList.toggle('is-floating', isIntersecting);
    }
  }, {rootMargin: '90px 0px'});

  function artworkIn(node) {
    if (!(node instanceof Element)) return [];
    const nested = node.querySelectorAll(selector);
    return node.matches(selector) ? [node, ...nested] : nested;
  }

  for (const item of artworkIn(document.body)) observer.observe(item);

  // The carousel and case viewer rebuild their artwork when a project or language changes.
  const replacements = new MutationObserver(records => {
    for (const {addedNodes, removedNodes} of records) {
      for (const node of removedNodes) {
        for (const item of artworkIn(node)) observer.unobserve(item);
      }
      for (const node of addedNodes) {
        for (const item of artworkIn(node)) observer.observe(item);
      }
    }
  });
  for (const container of document.querySelectorAll('#project-grid,#case-content')) {
    replacements.observe(container, {childList: true});
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const properties = ['--pointer-x','--pointer-y','--pointer-axis-x','--pointer-axis-y','--pointer-tilt'];
  let current, pending, frame;

  function clear() {
    if (!current) return;
    current.removeAttribute('data-tracking');
    for (const property of properties) current.style.removeProperty(property);
    current = null;
  }

  function follow() {
    frame = 0;
    const event = pending;
    pending = null;
    const item = event.target.closest?.(selector);
    if (item !== current) clear();
    if (!item?.isConnected || item.matches('.ar-paper-group,.word-art,[data-side="rear"]') ||
        item.closest('.dragging,.arcade-playing')) return;

    const bounds = item.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const edge = value => Math.min(1,Math.max(-1,value));
    const x = edge((event.clientX - bounds.left) / bounds.width * 2 - 1);
    const y = edge((event.clientY - bounds.top) / bounds.height * 2 - 1);
    const amount = Math.hypot(x,y);
    current = item;
    item.setAttribute('data-tracking','');
    const values = [x*10+'px',y*9+'px',amount ? -y/amount : 0,amount ? x/amount : 1,amount*6+'deg'];
    properties.forEach((name,i) => item.style.setProperty(name,values[i]));
  }

  function resetPointer() {
    cancelAnimationFrame(frame);
    frame = 0;
    pending = null;
    clear();
  }

  document.addEventListener('pointermove',event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    pending = event;
    if (!frame) frame = requestAnimationFrame(follow);
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',resetPointer);
  addEventListener('blur',resetPointer);
  addEventListener('scroll',resetPointer,{passive:true});
  reduced.addEventListener('change',resetPointer);
})();
