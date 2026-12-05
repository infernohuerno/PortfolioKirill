(() => {
  const reel = document.querySelector('.motion-reel');
  if (!reel) return;

  const paths = [2, 3, 4, 5, 6, 1].map((number) => `motion/motion-${String(number).padStart(2, '0')}`);
  const slots = ['previous', 'current', 'next'];
  const labels = {
    ru: {
      reel: 'Анимации Кирилла Катина', carousel: 'слайдер',
      star: 'Рассыпать звёздочку и показать анимацию',
      position: (current, total) => `Анимация ${current} из ${total}`,
      screen: 'Листать анимации'
    },
    en: {
      reel: 'Kirill Katin’s animations', carousel: 'carousel',
      star: 'Scatter the star and reveal the animation',
      position: (current, total) => `Animation ${current} of ${total}`,
      screen: 'Browse animations'
    }
  };
  const stage = reel.querySelector('.motion-stage');
  const star = reel.querySelector('.reel-star');
  const screen = reel.querySelector('.motion-screen');
  const cards = slots.map((slot, position) => {
    const element = screen.querySelector(`.motion-card--${slot}`);
    return { element, image: element.querySelector('img'), offset: position - 1 };
  });
  const status = reel.querySelector('.motion-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const downloads = new Map();
  let index = 0;
  let revealed = false;
  let ignoreHover = false;
  let swipe = null;
  let introTimeout;
  let lastWheelEvent = -Infinity;
  let lastWheelSlide = -Infinity;
  let wheelDistance = 0;

  function updateLabels() {
    const copy = labels[document.documentElement.lang] || labels.ru;
    reel.setAttribute('aria-label', copy.reel);
    reel.setAttribute('aria-roledescription', copy.carousel);
    star.setAttribute('aria-label', copy.star);
    status.textContent = copy.position(index + 1, paths.length);
    screen.setAttribute('aria-label', copy.screen);
  }

  function loadGif(source) {
    if (downloads.has(source)) return downloads.get(source);
    const download = new Promise((resolve, reject) => {
      const asset = new Image();
      asset.onload = () => resolve(true);
      asset.onerror = reject;
      asset.src = source;
    }).catch(() => {
      downloads.delete(source);
      return false;
    });
    downloads.set(source, download);
    return download;
  }

  async function setArtwork(card) {
    const { image, offset } = card;
    const path = paths[(index + offset + paths.length) % paths.length];
    if (image.dataset.path !== path || reduced.matches) {
      image.dataset.path = path;
      image.src = `${path}.webp`;
    }
    if (reduced.matches) return;
    if (offset && image.getAttribute('src') === `${path}.gif`) return;
    const source = `${path}${offset ? '-small' : ''}.gif`;
    const loaded = await loadGif(source);
    if (loaded && card.offset === offset && image.dataset.path === path && !reduced.matches) {
      if (image.getAttribute('src') !== source) image.src = source;
    }
  }

  function unfold(focus = false) {
    if (revealed) return;
    revealed = true;
    stage.classList.add('has-clip', 'is-unfolding');
    introTimeout = setTimeout(() => stage.classList.remove('is-unfolding'), 810);
    star.setAttribute('aria-expanded', 'true');
    screen.tabIndex = 0;
    cards.forEach(setArtwork);
    if (focus) screen.focus({ preventScroll: true });
  }

  function fold(focus = false) {
    if (!revealed) return;
    revealed = false;
    clearTimeout(introTimeout);
    stage.classList.remove('has-clip', 'is-unfolding');
    resetSwipe();
    wheelDistance = 0;
    star.setAttribute('aria-expanded', 'false');
    screen.tabIndex = -1;
    cards.forEach((card) => card.entrance?.cancel());
    if (focus) star.focus({ preventScroll: true });
  }

  function step(direction, focus = false) {
    index = (index + direction + paths.length) % paths.length;
    const recycled = cards.find((card) => card.offset === -direction);
    if (revealed && !reduced.matches) recycled.element.classList.add('is-recycling');
    for (const card of cards) {
      const oldSlot = slots[card.offset + 1];
      card.offset = card === recycled ? direction : card.offset - direction;
      card.element.classList.replace(`motion-card--${oldSlot}`, `motion-card--${slots[card.offset + 1]}`);
    }
    updateLabels();
    if (!revealed) {
      unfold(focus);
      return;
    }

    stage.classList.remove('is-unfolding');
    cards.forEach(setArtwork);
    if (!reduced.matches) {
      recycled.entrance?.cancel();
      recycled.entrance = recycled.element.animate([
        { opacity: 0, translate: `${direction * 24}px 0`, scale: .92 },
        { opacity: 1, translate: 'none', scale: 1 }
      ], { duration: 400, delay: 65, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.27,1)' });
      requestAnimationFrame(() => {
        // Resolve the new position without transitioning the recycled card across the deck.
        recycled.element.getBoundingClientRect();
        recycled.element.classList.remove('is-recycling');
      });
    }
  }

  function containsPointer(event) {
    const bounds = reel.getBoundingClientRect();
    return event.clientX >= bounds.left && event.clientX <= bounds.right &&
      event.clientY >= bounds.top && event.clientY <= bounds.bottom;
  }

  function resetSwipe() {
    swipe = null;
    screen.classList.remove('is-dragging');
    screen.style.removeProperty('--reel-drag');
  }

  function onWheel(event) {
    if (!revealed || swipe?.dragging || event.ctrlKey || event.metaKey || !event.cancelable) return;
    const dominant = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!dominant) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    const now = performance.now();
    event.preventDefault();
    if (now - lastWheelEvent > 160 || Math.sign(wheelDistance) !== Math.sign(dominant)) wheelDistance = 0;
    lastWheelEvent = now;
    if (now - lastWheelSlide < 465) return;
    wheelDistance += dominant * unit;
    if (Math.abs(wheelDistance) < 28) return;
    step(Math.sign(wheelDistance));
    lastWheelSlide = now;
    wheelDistance = 0;
  }

  star.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && !ignoreHover && !reduced.matches) unfold();
  });
  star.addEventListener('click', (event) => unfold(event.detail === 0));
  reel.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    ignoreHover = false;
    if (!swipe?.dragging) fold(document.activeElement === screen);
  });
  stage.addEventListener('wheel', onWheel, { passive: false });
  reel.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest('a')) return;
    if (event.key === 'Escape' && revealed) {
      event.preventDefault();
      ignoreHover = true;
      fold(true);
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (!event.repeat) step(event.key === 'ArrowLeft' ? -1 : 1, true);
    }
  });

  stage.addEventListener('pointerdown', (event) => {
    if (revealed && event.isPrimary && event.button === 0) {
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    }
  });
  window.addEventListener('pointermove', (event) => {
    if (event.pointerId !== swipe?.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.dragging) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        resetSwipe();
        return;
      }
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      swipe.dragging = true;
      stage.setPointerCapture(event.pointerId);
      screen.classList.add('is-dragging');
    }
    if (!reduced.matches) {
      const limit = screen.clientWidth * .24;
      screen.style.setProperty('--reel-drag', `${Math.max(-limit, Math.min(limit, dx * .62))}px`);
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (swipe?.id !== event.pointerId) return;
    const { x, dragging } = swipe;
    resetSwipe();
    if (!dragging) return;
    if (event.pointerType === 'mouse' && !containsPointer(event)) {
      fold();
      return;
    }
    const dx = event.clientX - x;
    if (Math.abs(dx) >= Math.min(52, stage.clientWidth * .12)) step(dx < 0 ? 1 : -1);
  });
  window.addEventListener('pointercancel', (event) => { if (event.pointerId === swipe?.id) resetSwipe(); });
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && !reel.contains(event.target)) fold();
  });
  reduced.addEventListener('change', () => { if (revealed) cards.forEach(setArtwork); });
  new MutationObserver(updateLabels).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if ('IntersectionObserver' in window) {
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      if (!reduced.matches) loadGif(`${paths[index]}.gif`);
      nearby.disconnect();
    }, { rootMargin: '220px' });
    nearby.observe(stage);
  }
  updateLabels();
  star.disabled = false;
})();
