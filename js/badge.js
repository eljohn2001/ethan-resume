// Swinging ID badge in the hero: a damped pendulum you can grab and fling.
// The physics is pure so it can be unit-tested in Node.
export const MAX_ANGLE = 35;       // degrees either side
const STIFFNESS = 38;              // pull back to center
const DAMPING = 2.4;               // how fast the swing dies down
const MAX_DT = 1 / 30;             // big gaps (hidden tab) are split into small steps

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function stepPendulum(state, dt) {
  let { angle, velocity } = state;
  let left = Math.max(0, dt);
  while (left > 0) {
    const h = Math.min(left, MAX_DT);
    velocity += (-STIFFNESS * angle - DAMPING * velocity) * h;
    angle = clamp(angle + velocity * h, -MAX_ANGLE, MAX_ANGLE);
    left -= h;
  }
  return { angle, velocity };
}

// Card bottom follows the pointer: rotating clockwise moves the bottom left.
export function dragAngle(dx) {
  if (dx === 0) return 0;
  return clamp(-dx * 0.22, -MAX_ANGLE, MAX_ANGLE);
}

export function initBadge(root = document) {
  const badge = root.querySelector?.('[data-badge]');
  if (!badge || typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let state = { angle: 14, velocity: 0 };   // drops in with a swing
  let drag = null;
  let frame = 0;
  let last = 0;

  const paint = () => badge.style.setProperty('--angle', `${state.angle.toFixed(2)}deg`);
  const tick = (now) => {
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (!drag) state = stepPendulum(state, dt);
    paint();
    if (drag || Math.abs(state.angle) > 0.02 || Math.abs(state.velocity) > 0.02) {
      frame = requestAnimationFrame(tick);
    } else {
      state = { angle: 0, velocity: 0 }; paint(); frame = 0; last = 0;
    }
  };
  const wake = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };

  badge.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, prevAngle: state.angle, t: performance.now() };
    badge.setPointerCapture(e.pointerId);
    badge.classList.add('is-grabbing');
    wake();
  });
  badge.addEventListener('pointermove', (e) => {
    if (drag) {
      const now = performance.now();
      const angle = dragAngle(e.clientX - drag.x);
      const dt = Math.max(0.001, (now - drag.t) / 1000);
      state = { angle, velocity: (angle - drag.prevAngle) / dt };
      drag.prevAngle = angle; drag.t = now;
    }
  });
  const release = () => {
    if (!drag) return;
    drag = null;
    state.velocity = clamp(state.velocity, -400, 400);
    badge.classList.remove('is-grabbing');
    wake();
  };
  badge.addEventListener('pointerup', release);
  badge.addEventListener('pointercancel', release);
  // A light brush of the pointer nudges it, like walking past a hanging badge.
  badge.addEventListener('pointerenter', (e) => {
    if (drag || e.pointerType !== 'mouse') return;
    const r = badge.getBoundingClientRect();
    state.velocity += e.clientX < r.left + r.width / 2 ? -40 : 40;
    wake();
  });

  paint();
  wake();
}
