// Skills: glass folders. They assemble as they scroll into view, lean toward the
// pointer, and open (click, Enter or Space) to fan their tool tiles out. One open at a time;
// Esc or a click elsewhere closes it.
import { paintArt } from './folder-art.js';

// Paint each folder's print once, a little before it scrolls into view, at the back's own size.
function paintBacks(folders) {
  const paint = (f) => {
    const back = f.querySelector('.tk-back');
    const { width, height } = back.getBoundingClientRect();
    if (!width || !f.dataset.art) return;
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    paintArt(f.dataset.art, Number(f.dataset.seed) || 3, width * d, height * 1.15 * d).then((c) => {
      f.style.setProperty('--art', `url(${c.toDataURL('image/jpeg', 0.9)})`);
    });
  };
  if (!('IntersectionObserver' in window)) { folders.forEach(paint); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { paint(e.target); io.unobserve(e.target); } });
  }, { rootMargin: '400px 0px' });
  folders.forEach((f) => io.observe(f));
}

export function initToolkit() {
  const grid = document.querySelector('[data-toolkit]');
  if (!grid) return;
  const folders = [...grid.querySelectorAll('.tk-folder')];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  paintBacks(folders);

  const settle = (f) => setTimeout(() => f.classList.add('is-settled'), 1200);
  if (reduced || !('IntersectionObserver' in window)) {
    folders.forEach((f) => f.classList.add('is-in', 'is-settled'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in'); settle(e.target); io.unobserve(e.target);
      });
    }, { threshold: 0.35 });
    folders.forEach((f) => io.observe(f));
  }

  // Open = the tiles fanned up out of the folder. The tools are named on the glass either way,
  // so this is a pressed/unpressed toggle rather than something that reveals hidden content.
  const setOpen = (f, open) => {
    f.classList.toggle('is-open', open);
    f.querySelector('.tk-btn').setAttribute('aria-pressed', String(open));
  };
  folders.forEach((f) => setOpen(f, false));
  const closeAll = (except) => folders.forEach((f) => { if (f !== except && f.classList.contains('is-open')) setOpen(f, false); });

  folders.forEach((f) => {
    const btn = f.querySelector('.tk-btn');
    btn.addEventListener('click', () => {
      const open = !f.classList.contains('is-open');
      closeAll(f);
      setOpen(f, open);
    });
    // Lean toward the pointer (and move the glass sheen with it).
    if (finePointer && !reduced) {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
        btn.style.setProperty('--ry', `${((x - 0.5) * 14).toFixed(2)}deg`);
        btn.style.setProperty('--rx', `${((0.5 - y) * 10).toFixed(2)}deg`);
        btn.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
        btn.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      });
      btn.addEventListener('pointerleave', () => { btn.style.setProperty('--rx', '0deg'); btn.style.setProperty('--ry', '0deg'); });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = folders.find((f) => f.classList.contains('is-open'));
    if (open) { setOpen(open, false); open.querySelector('.tk-btn').focus(); }
  });
  document.addEventListener('click', (e) => { if (!grid.contains(e.target)) closeAll(); });
}
