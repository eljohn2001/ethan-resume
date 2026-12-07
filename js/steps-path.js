// "How I work": a winding route with one waypoint per step, a knob that rides it, and a
// fan of step cards underneath. Drag the knob along the route, swipe the cards, use the
// arrow buttons or the arrow keys. It plays on its own while on screen until a visitor
// takes over. Adapted from the 21st.dev "Path Stepper" (cd-steps-path) in plain JS,
// in the site's black, gray and white.
// Markup: [data-steps-path] holding .sp-track, .sp-cards > .sp-card, .sp-prev, .sp-next,
// .sp-play and .sp-status. Without JS the cards show as a plain list.

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PH = 92; // route height
const PAD = 26; // route inset at each end
const wave = (t) => 46 + 21 * Math.sin(t * Math.PI * 2.3 + 0.55);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const NS = 'http://www.w3.org/2000/svg';
const ICON = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  play: '<path d="M6 4l14 8-14 8z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  next: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  again: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
};
const svg = (name, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

export function initStepsPath(root) {
  if (!root) return;
  const track = root.querySelector('.sp-track');
  const stage = root.querySelector('.sp-stage');
  const cards = [...root.querySelectorAll('.sp-card')];
  const status = root.querySelector('.sp-status');
  const prevBtn = root.querySelector('.sp-prev');
  const nextBtn = root.querySelector('.sp-next');
  const playBtn = root.querySelector('.sp-play');
  const n = cards.length;
  if (!track || n < 2) return;
  const last = n - 1;
  const titles = cards.map((c) => c.querySelector('h3').textContent.trim());

  // ---- Build the route, the waypoints and the knob ----
  const route = document.createElementNS(NS, 'svg');
  route.setAttribute('class', 'sp-svg');
  route.setAttribute('aria-hidden', 'true');
  route.innerHTML = `<defs><linearGradient id="sp-grad" x1="0" x2="1"><stop offset="0" class="sp-stop-a"/><stop offset="1" class="sp-stop-b"/></linearGradient></defs>
    <path class="sp-route" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 11"/>
    <path class="sp-fill" fill="none" stroke-width="6" stroke-linecap="round" stroke="url(#sp-grad)"/>`;
  track.append(route);
  const routePath = route.querySelector('.sp-route');
  const fillPath = route.querySelector('.sp-fill');

  const points = titles.map((title, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sp-point';
    b.tabIndex = -1;
    b.setAttribute('aria-label', `Go to step ${i + 1}: ${title}`);
    b.innerHTML = `<span>${i + 1}</span>`;
    b.addEventListener('click', () => { stopPlay(); settle(i); });
    track.append(b);
    return b;
  });

  const knobWrap = document.createElement('div');
  knobWrap.className = 'sp-knob-wrap';
  knobWrap.innerHTML = '<span class="sp-burst" aria-hidden="true"></span><div class="sp-knob" role="slider" tabindex="0" aria-label="Step" aria-orientation="horizontal" aria-valuemin="1"><span></span></div>';
  track.append(knobWrap);
  const knob = knobWrap.querySelector('.sp-knob');
  const burstBox = knobWrap.querySelector('.sp-burst');
  knob.setAttribute('aria-valuemax', String(n));

  // ---- State ----
  let W = track.clientWidth || 600;
  let pos = 0; // continuous position, 0..n-1
  let step = 0;
  let vel = 0;
  let target = null;
  let raf = 0;
  let playing = false;
  let timer = 0;
  let drag = null;
  let cardW = 300;

  const px = (t) => PAD + t * (W - PAD * 2);
  const pathFor = (upTo) => {
    const c = Math.max(2, Math.round(upTo * 90));
    let d = '';
    for (let i = 0; i < c; i++) { const t = (i / (c - 1)) * upTo; d += `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${wave(t).toFixed(1)}`; }
    return d;
  };

  const layout = () => {
    W = track.clientWidth || W;
    cardW = Math.min(W < 640 ? 300 : 360, W - 60);
    route.setAttribute('width', W);
    route.setAttribute('height', PH);
    routePath.setAttribute('d', pathFor(1));
    points.forEach((b, i) => { const t = i / last; b.style.left = `${px(t) - 22}px`; b.style.top = `${wave(t) - 22}px`; });
    cards.forEach((c) => { c.style.width = `${cardW}px`; c.style.marginLeft = `${-cardW / 2}px`; });
    stage.style.height = `${Math.max(...cards.map((c) => c.offsetHeight)) + 8}px`;
    render();
  };

  const render = () => {
    const still = reducedMotion();
    const tc = clamp(pos / last, 0, 1);
    fillPath.setAttribute('d', pathFor(tc));
    const kt = pos / last;
    knobWrap.style.transform = `translate(${px(kt) - 22}px, ${wave(clamp(kt, -0.1, 1.1)) - 22}px)`;
    cards.forEach((c, i) => {
      const d = i - pos;
      const ad = Math.abs(d);
      const x = still ? d * (cardW + 16) : Math.sign(d) * Math.min(ad, 1) * cardW * 0.7 + Math.max(0, ad - 1) * cardW * 0.2 * Math.sign(d);
      const rot = still ? 0 : clamp(d, -1.3, 1.3) * -30;
      const sc = still ? 1 : 1 - Math.min(ad, 2) * 0.1;
      c.style.transform = `translateX(${x}px) rotateY(${rot}deg) scale(${sc})`;
      c.style.opacity = String(Math.max(0, 1 - ad * (still ? 1 : 0.45)));
      c.style.zIndex = String(100 - Math.round(ad * 10));
      const num = c.querySelector('.sp-num');
      if (num) num.style.transform = `translateX(${still ? 0 : d * -30}px)`;
    });
    const now = clamp(Math.round(pos), 0, last);
    if (now !== step) { step = now; describe(); }
  };

  const describe = () => {
    status.textContent = `Step ${step + 1} of ${n}: ${titles[step]}${playing ? ' · autoplaying' : ''}`;
    knob.setAttribute('aria-valuenow', String(step + 1));
    knob.setAttribute('aria-valuetext', `Step ${step + 1}: ${titles[step]}`);
    points.forEach((b, i) => {
      b.classList.toggle('is-done', i <= step);
      b.classList.toggle('is-current', i === step);
      b.querySelector('span').innerHTML = i < step ? svg('check', 14) : String(i + 1);
    });
    cards.forEach((c, i) => c.setAttribute('aria-hidden', String(i !== step)));
    prevBtn.disabled = step === 0;
    const end = step === last;
    nextBtn.innerHTML = end ? `Start over ${svg('again')}` : `Next ${svg('next')}`;
  };

  // A damped spring toward `target`; a burst of dots when it lands.
  const tick = (() => {
    let prev = 0;
    return (now) => {
      const dt = Math.min(0.032, prev ? (now - prev) / 1000 : 0.016);
      prev = now;
      if (target === null) { raf = 0; prev = 0; return; }
      const a = -160 * (pos - target) - 17 * vel;
      vel += a * dt;
      pos += vel * dt;
      if (Math.abs(pos - target) < 0.001 && Math.abs(vel) < 0.01) {
        pos = target; vel = 0; target = null; render(); burst();
        raf = 0; prev = 0; return;
      }
      render();
      raf = requestAnimationFrame(tick);
    };
  })();

  const settle = (to, velocity = 0) => {
    const t = clamp(to, 0, last);
    if (reducedMotion()) { pos = t; vel = 0; target = null; render(); return; }
    target = t;
    vel = velocity;
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const burst = () => {
    if (reducedMotion() || !burstBox.animate) return;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const dot = document.createElement('span');
      if (k % 2) dot.className = 'is-alt';
      burstBox.append(dot);
      dot.animate(
        [{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 34}px, ${Math.sin(a) * 34}px) scale(0.2)`, opacity: 0 }],
        { duration: 700, easing: 'ease-out' },
      ).onfinish = () => dot.remove();
    }
  };

  // ---- Autoplay: runs while the section is on screen, stops for good once a visitor steps in ----
  let userTookOver = false;
  const setPlaying = (on) => {
    playing = on;
    clearInterval(timer);
    if (on) timer = setInterval(() => { if (!drag) settle(step >= last ? 0 : step + 1); }, 3800);
    playBtn.innerHTML = svg(on ? 'pause' : 'play');
    playBtn.setAttribute('aria-label', on ? 'Pause autoplay' : 'Play autoplay');
    playBtn.setAttribute('aria-pressed', String(on));
    describe();
  };
  const stopPlay = () => { userTookOver = true; if (playing) setPlaying(false); };
  playBtn.addEventListener('click', () => { userTookOver = playing; setPlaying(!playing); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      if (userTookOver || reducedMotion()) return;
      setPlaying(e.isIntersecting);
    }, { threshold: 0.5 }).observe(root);
  }

  // ---- Dragging the knob or the cards ----
  const begin = (kind) => (e) => {
    if (e.button > 0) return;
    stopPlay();
    e.currentTarget.setPointerCapture(e.pointerId);
    target = null;
    drag = { kind, v: 0, t: performance.now(), p: pos, x: e.clientX };
  };
  const move = (e) => {
    if (!drag) return;
    let next;
    if (drag.kind === 'knob') { const b = track.getBoundingClientRect(); next = ((e.clientX - b.left - PAD) / (W - PAD * 2)) * last; }
    else next = drag.p - (e.clientX - drag.x) / (cardW * 0.7);
    const now = performance.now();
    drag.v = ((next - pos) / Math.max(1, now - drag.t)) * 1000;
    drag.t = now;
    pos = clamp(next, -0.2, n - 0.8);
    render();
  };
  const end = () => { const d = drag; drag = null; if (d) settle(Math.round(pos + d.v * 0.1), d.v); };
  for (const [el, kind] of [[knob, 'knob'], [stage, 'card']]) {
    el.addEventListener('pointerdown', begin(kind));
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  knob.addEventListener('keydown', (e) => {
    const to = { ArrowRight: step + 1, ArrowUp: step + 1, ArrowLeft: step - 1, ArrowDown: step - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    stopPlay();
    settle(to);
  });
  prevBtn.addEventListener('click', () => { stopPlay(); settle(step - 1); });
  nextBtn.addEventListener('click', () => { stopPlay(); settle(step === last ? 0 : step + 1); });

  root.classList.add('is-ready');
  new ResizeObserver(layout).observe(track);
  layout();
  setPlaying(false);
}
