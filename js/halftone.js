// Halftone wordmark: a name set huge across the bottom of the footer, cropped by the
// bottom edge and printed as a field of dots. Each dot is sized by how much of the
// letter covers its cell, so the letters keep their edges at any width. Moving the
// pointer across it pushes the dots aside on springs (they shade toward gray as they
// move), and a click sends a ring through the word.
// Adapted from the 21st.dev "Halftone Wordmark Footer" (wordmark only), in plain JS.
// Colours follow the site theme: the dots use the band's text colour.

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Dot radius for a cell coverage in [0, 1]: area-true, so tone stays even. */
const dotRadius = (coverage, gap) => Math.sqrt(Math.max(0, Math.min(1, coverage))) * gap * 0.56;

/** "rgb(r, g, b)" or "#rrggbb" → [r, g, b]. */
function parseColor(value) {
  const rgb = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(value);
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3]];
  const hex = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  return [128, 128, 128];
}

export function initHalftone(band) {
  if (!band) return;
  const canvas = band.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  const word = band.dataset.word || 'Eljohn';
  const CROP = 0.2; // share of the cap height hidden below the bottom edge
  const RADIUS = 80; // how far the pointer pushes, in px
  let w = 0, h = 0, dpr = 1, gap = 6;
  let px = -1e5, py = -1e5;
  let raf = 0, visible = true, awake = true;
  let ring = { x: 0, y: 0, t: -1 };
  let dots = new Float32Array(0); // x, y, vx, vy, hx, hy, r per dot
  let count = 0;
  let ink = [0, 0, 0], warm = [128, 128, 128], inkCss = '#000';

  const readColors = () => {
    const cs = getComputedStyle(band);
    inkCss = cs.color;
    ink = parseColor(cs.color);
    warm = parseColor(cs.getPropertyValue('--halftone-warm') || '#888');
  };

  const layout = () => {
    w = Math.max(1, Math.round(band.clientWidth));
    gap = w < 600 ? 4 : w < 1000 ? 5 : 6;
    const weight = 800;
    const family = getComputedStyle(band).fontFamily;

    // Fit the word to the width, then size the band to the visible part of it.
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `${weight} 100px ${family}`;
    const size = (w * 0.98 / probe.measureText(word).width) * 100;
    probe.font = `${weight} ${size}px ${family}`;
    const box = probe.measureText(word);
    const cap = box.actualBoundingBoxAscent || size * 0.72;
    const top = gap * 2;
    h = Math.round(top + cap * (1 - CROP));
    band.style.height = `${h}px`;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    // Set the word once on a 1x mask, then sample it cell by cell.
    const mask = document.createElement('canvas');
    mask.width = w; mask.height = h;
    const m = mask.getContext('2d', { willReadFrequently: true });
    m.font = `${weight} ${size}px ${family}`;
    m.textBaseline = 'alphabetic';
    m.fillStyle = '#000';
    m.fillText(word, (w - box.width) / 2 - (box.actualBoundingBoxLeft < 0 ? box.actualBoundingBoxLeft : 0), h + cap * CROP);
    const img = m.getImageData(0, 0, w, h).data;

    const cols = Math.ceil(w / gap), rows = Math.ceil(h / gap);
    const tmp = [];
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        let sum = 0; // coverage: average alpha over a 3×3 sample of the cell
        for (let sy = 0; sy < 3; sy++) {
          for (let sx = 0; sx < 3; sx++) {
            const x = Math.min(w - 1, Math.floor(gx * gap + ((sx + 0.5) * gap) / 3));
            const y = Math.min(h - 1, Math.floor(gy * gap + ((sy + 0.5) * gap) / 3));
            sum += img[(y * w + x) * 4 + 3];
          }
        }
        const cov = sum / (9 * 255);
        if (cov < 0.06) continue;
        const hx = gx * gap + gap / 2, hy = gy * gap + gap / 2;
        tmp.push(hx, hy, 0, 0, hx, hy, dotRadius(cov, gap));
      }
    }
    dots = new Float32Array(tmp);
    count = tmp.length / 7;
    awake = true;
  };

  const draw = (now) => {
    const still = reducedMotion();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const r = still ? 0 : RADIUS;
    const ringAge = ring.t < 0 ? 1e9 : now - ring.t;
    const ringR = ringAge * 0.9;
    let moving = false;
    for (let i = 0; i < count; i++) {
      const j = i * 7;
      let x = dots[j], y = dots[j + 1], vx = dots[j + 2], vy = dots[j + 3];
      const hx = dots[j + 4], hy = dots[j + 5];
      if (!still) {
        if (ringAge < 900) { // the click ring pushes dots outward as it passes
          const dx = hx - ring.x, dy = hy - ring.y;
          const d = Math.sqrt(dx * dx + dy * dy) + 0.001;
          const band = 1 - Math.min(1, Math.abs(d - ringR) / 26);
          if (band > 0) { const f = band * 3.2 * (1 - ringAge / 900); vx += (dx / d) * f; vy += (dy / d) * f; }
        }
        const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
        if (r > 0 && d2 < r * r) { const d = Math.sqrt(d2) + 0.001; const f = (1 - d / r) * 2.6; vx += (dx / d) * f; vy += (dy / d) * f; }
        vx = (vx + (hx - x) * 0.05) * 0.84;
        vy = (vy + (hy - y) * 0.05) * 0.84;
        x += vx; y += vy;
        if (Math.abs(vx) + Math.abs(vy) > 0.02 || Math.abs(x - hx) + Math.abs(y - hy) > 0.05) moving = true;
        else { x = hx; y = hy; vx = 0; vy = 0; }
        dots[j] = x; dots[j + 1] = y; dots[j + 2] = vx; dots[j + 3] = vy;
      }
      const k = Math.min(1, Math.hypot(x - hx, y - hy) / 28);
      ctx.fillStyle = k > 0.02
        ? `rgb(${Math.round(ink[0] + (warm[0] - ink[0]) * k)},${Math.round(ink[1] + (warm[1] - ink[1]) * k)},${Math.round(ink[2] + (warm[2] - ink[2]) * k)})`
        : inkCss;
      ctx.beginPath();
      ctx.arc(x, y, dots[j + 6], 0, 6.2832);
      ctx.fill();
    }
    awake = moving || ringAge < 900 || px > -1e4; // sleep once everything is home
  };

  const loop = (now) => { raf = 0; if (!visible) return; draw(now); if (awake) raf = requestAnimationFrame(loop); };
  const wake = () => { awake = true; if (!raf && visible) raf = requestAnimationFrame(loop); };
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

  band.addEventListener('pointermove', (e) => { [px, py] = local(e); wake(); });
  band.addEventListener('pointerleave', () => { px = py = -1e5; wake(); });
  band.addEventListener('pointerdown', (e) => {
    if (reducedMotion()) return;
    const [x, y] = local(e);
    ring = { x, y, t: performance.now() };
    wake();
  });

  const refresh = () => { layout(); wake(); };
  readColors();
  layout();
  draw(performance.now());

  let lastW = w;
  new ResizeObserver(() => { if (Math.round(band.clientWidth) !== lastW) { lastW = Math.round(band.clientWidth); refresh(); } }).observe(band);
  new IntersectionObserver(([e]) => { visible = e ? e.isIntersecting : true; if (visible) wake(); }).observe(band);
  // A canvas never asks for a web font, so load the heavy weight, then re-set the word in it.
  document.fonts?.load(`800 100px ${getComputedStyle(band).fontFamily}`).then(refresh, () => {});
  // Theme switches: re-read the colours and redraw.
  const recolor = () => { readColors(); wake(); };
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
}
