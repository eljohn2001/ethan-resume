// Ethan's digital resume: theme toggle, the section nav in the header, scroll reveals,
// the footer character, glass sheen, Download PDF and the Skills folders.
import { printResume } from './print.js';
import { initToolkit } from './toolkit.js';
import { initHalftone } from './halftone.js';
import { initBadge } from './badge.js';
import { initCarousel } from './carousel.js';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
};

function initTheme() {
  const root = document.documentElement;
  const current = () => root.getAttribute('data-theme')
    || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.querySelectorAll('.theme-toggle').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(current() === 'dark'));
    btn.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      store.set('theme', next);
      btn.setAttribute('aria-pressed', String(next === 'dark'));
    });
  });
}

// Header nav: a glass lens slides to the section on screen. On narrow screens the link row
// scrolls sideways, so the current link is also scrolled into view (the row only, never the page).
function initSectionNav() {
  const nav = document.querySelector('.section-nav');
  if (!nav) return;
  const row = nav.querySelector('ul');
  const lens = nav.querySelector('.nav-indicator');
  const links = new Map([...nav.querySelectorAll('a')].map((a) => [a.hash.slice(1), a]));
  let currentId = null;

  const place = () => {
    const a = links.get(currentId);
    if (!a) { lens.classList.remove('is-ready'); return; }
    const n = nav.getBoundingClientRect();
    const r = a.getBoundingClientRect();
    lens.style.width = `${r.width}px`;
    lens.style.transform = `translateX(${r.left - n.left}px)`;
    lens.classList.add('is-ready');
  };
  const mark = (id) => {
    currentId = id;
    links.forEach((a, key) => (key === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const a = links.get(id);
    if (a && row.scrollWidth > row.clientWidth) {
      row.scrollTo({ left: a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    place();
  };

  row.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);
  document.fonts?.ready.then(place);

  const sections = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  // The current section is the last one whose top has passed a line a third of the way
  // down the screen. Above the first (in the hero) none is; at the very bottom, the last is.
  const update = () => {
    const doc = document.documentElement;
    let id = null;
    if (window.scrollY + window.innerHeight >= doc.scrollHeight - 4) {
      id = sections[sections.length - 1]?.id ?? null;
    } else {
      const line = window.innerHeight / 3;
      sections.forEach((s) => { if (s.getBoundingClientRect().top <= line) id = s.id; });
    }
    if (id !== currentId) mark(id);
  };
  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function initReveal() {
  const items = document.querySelectorAll('.scroll-reveal');
  if (!('IntersectionObserver' in window) || reducedMotion()) { items.forEach((el) => el.classList.add('is-visible')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -10% 0px' });
  items.forEach((el) => io.observe(el));
}

// The 3D character slides in from the footer's right edge once the footer is on screen.
function initPeek() {
  const footer = document.querySelector('.site-footer');
  if (!footer?.querySelector('.footer-peek')) return;
  if (!('IntersectionObserver' in window) || reducedMotion()) { footer.classList.add('is-peeking'); return; }
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    footer.classList.add('is-peeking');
    io.disconnect();
  }, { threshold: 0.3 });
  io.observe(footer);
}

// Glass controls: the sheen follows the pointer.
function initGlass() {
  if (!window.matchMedia('(pointer: fine)').matches || reducedMotion()) return;
  const GLASS = '.brand, .section-nav, .icon-btn, .btn';
  let last = null;
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.(GLASS);
    if (last && last !== el) { last.style.removeProperty('--gx'); last.style.removeProperty('--gy'); }
    last = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--gx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  }, { passive: true });
}

function boot() {
  initTheme();
  initSectionNav();
  initReveal();
  initPeek();
  initGlass();
  initToolkit();
  initHalftone(document.querySelector('[data-halftone]'));
  initBadge();
  initCarousel(document.querySelector('[data-carousel]'));
  document.querySelectorAll('[data-paper-print]').forEach((b) => b.addEventListener('click', printResume));
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
