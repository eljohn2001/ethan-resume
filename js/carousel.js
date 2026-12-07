// Projects on phones: the cards sit in a sideways, snapping row (CSS), and this adds the
// dots under it. The dots follow the card in view and jump to a card when tapped.
// On wider screens the row is a grid and the dots stay hidden.

export function initCarousel(list) {
  const dots = list?.parentElement.querySelector('[data-carousel-dots]');
  if (!list || !dots) return;
  const items = [...list.children];
  if (items.length < 2) return;

  const buttons = items.map((item, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Show project ${i + 1} of ${items.length}`);
    b.addEventListener('click', () => {
      const pad = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0;
      list.scrollTo({ left: item.offsetLeft - list.offsetLeft - pad, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    dots.append(b);
    return b;
  });
  dots.hidden = false;

  let current = -1;
  const update = () => {
    const box = list.getBoundingClientRect();
    let best = 0, bestDist = Infinity;
    items.forEach((item, i) => {
      const d = Math.abs(item.getBoundingClientRect().left - box.left);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    // At the very end the last card can't reach the left edge, so mark it once fully scrolled.
    if (list.scrollLeft + list.clientWidth >= list.scrollWidth - 4) best = items.length - 1;
    if (best === current) return;
    current = best;
    buttons.forEach((b, i) => b.setAttribute('aria-current', String(i === best)));
  };
  let queued = false;
  list.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}
