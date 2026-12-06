import { state, clamp, whenVisible } from './state.js';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const { reduced, fine } = state;

/* ---------- intro curtain ---------- */
const curtain = $('#curtain');
const hideCurtain = () => curtain && curtain.classList.add('out');
if (reduced) hideCurtain(); else setTimeout(hideCurtain, 900);
addEventListener('load', () => setTimeout(hideCurtain, reduced ? 0 : 500));

/* ---------- text scramble ---------- */
const GL = '!<>-_\\/[]{}—=+*^?#01';
function scramble(el, dur = 700) {
  if (reduced) return;
  const to = el.dataset.text || el.textContent; el.dataset.text = to;
  const t0 = performance.now();
  (function f(now) {
    const p = clamp((now - t0) / dur);
    let out = '';
    for (let i = 0; i < to.length; i++) {
      const ch = to[i];
      out += (ch === ' ' || ch === '·' || i < to.length * p) ? ch : GL[(Math.random() * GL.length) | 0];
    }
    el.textContent = out;
    if (p < 1) requestAnimationFrame(f); else el.textContent = to;
  })(t0);
}
$$('.scr').forEach((el) => { el.setAttribute('aria-label', el.dataset.text); });

/* ---------- reveal on scroll ---------- */
const io = new IntersectionObserver((es) => {
  es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    $$('.scr', e.target).forEach((s) => scramble(s));
  });
}, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
$$('[data-r]').forEach((el) => io.observe(el));
// failsafe so nothing stays hidden
setTimeout(() => $$('[data-r]:not(.in)').forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight * 1.2) el.classList.add('in'); }), 2500);
$$('h2.h2,.cta-h').forEach((h) => h.addEventListener('pointerenter', () => {}));

/* ---------- scroll: progress, hero story, nav ---------- */
const prog = $('#progress'), track = $('#heroTrack');
const chaps = $$('.chap'), roles = $$('.role');
const secs = ['top', 'trader', 'kol', 'builder', 'identity', 'contact'].map((id) => document.getElementById(id));
const navA = $$('.nav a'), dockA = $$('.dock a');
let lastC = -1, ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  const tr = track.getBoundingClientRect();
  const span = track.offsetHeight - innerHeight;
  state.heroP = clamp(-tr.top / span);
  const c = Math.min(2, Math.floor(state.heroP * 3 + 0.02));
  if (c !== lastC) { lastC = c; chaps.forEach((n, i) => n.classList.toggle('on', i === c)); roles.forEach((n, i) => n.classList.toggle('on', i === c)); }
  // active section
  let cur = 'top';
  for (const s of secs) if (s && s.getBoundingClientRect().top < innerHeight * 0.45) cur = s.id;
  navA.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
  dockA.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + (cur === 'identity' ? 'contact' : cur)));
  if (!reduced) parallax();
}
const par = $$('[data-par]');
function parallax() {
  par.forEach((el) => { const r = el.getBoundingClientRect(); const d = (r.top + r.height / 2 - innerHeight / 2) * parseFloat(el.dataset.par); el.style.transform = `translate3d(0,${d.toFixed(1)}px,0)`; });
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- marquee ---------- */
const mq = $('#marq');
const items = [['HYPE long', 'up'], ['HYPE short', 'dn'], ['memecoin plays', ''], ['Perp City', ''], ['live price', 'px'], ['ships on weekends', ''], ['three.js', ''], ['DM open', 'up']];
const row = items.map(([t, c]) => `<span class="${c}">${c === 'px' ? '<b data-livepx>HYPE …</b>' : t}</span>`).join('');
mq.innerHTML = row + row;

/* ---------- cursor + magnetic + tilt ---------- */
if (fine && !reduced) {
  html.classList.add('has-cur');
  const cur = $('#cur'), dot = $('.cur-dot'), ring = $('.cur-ring');
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px,${my}px)`; }, { passive: true });
  (function loop() { rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
  document.addEventListener('pointerover', (e) => { cur.classList.toggle('big', !!e.target.closest('a,button,.post,.flip,#ringCanvas')); });
  // magnetic
  $$('.mag').forEach((el) => {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1)}px)`; });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
// 3D tilt on posts, id cards (touch-safe: pointer events only fire hover on fine pointers)
function tilt(el, max = 9, lift = true) {
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${(px * max).toFixed(2)}deg) rotateX(${(-py * max).toFixed(2)}deg)${lift ? ' translateZ(8px)' : ''}`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
}
if (!reduced) {
  $$('.post.tilt,.idc.tilt').forEach((el) => { el.style.transition = 'transform .25s var(--ease), border-color .3s, box-shadow .4s, background .3s'; tilt(el, 8); });
  const term = $('#term');
  term.addEventListener('pointermove', (e) => { const r = term.getBoundingClientRect(); term.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%'); term.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%'); });
}

/* ---------- flip cards ---------- */
$$('.flip').forEach((card) => {
  const inner = $('.flip-in', card);
  const set = (on) => { card.classList.toggle('on', on); $$('.flipbtn', card).forEach((b) => { b.tabIndex = -1; }); const b = $(on ? '.back .flipbtn' : '.front .flipbtn', card); if (b) b.tabIndex = 0; $('.front .flipbtn', card).setAttribute('aria-pressed', on); };
  $$('.flipbtn', card).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); set(!card.classList.contains('on')); }));
  $('.front', card).addEventListener('click', (e) => { if (!e.target.closest('a')) set(true); });
  $$('.back a', card).forEach((a) => { a.tabIndex = 0; });
  if (!reduced && fine) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      card.classList.add('moving'); card.style.setProperty('--ry', (px * 12).toFixed(2) + 'deg'); card.style.setProperty('--rx', (-py * 10).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', () => { card.classList.remove('moving'); card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); });
  }
});

/* ---------- counters ---------- */
const days = Math.max(0, Math.floor((Date.now() - Date.UTC(2026, 9, 20)) / 864e5));
const dEl = $('#c-days'); if (dEl) { dEl.dataset.count = days; dEl.textContent = days; }
const cio = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  const to = +e.target.dataset.count, big = to > 999;
  if (reduced) { e.target.textContent = big ? to.toLocaleString('en-US') : to; return; }
  const t0 = performance.now(), D = 1400;
  (function f(now) { const p = clamp((now - t0) / D), v = Math.round(to * (1 - Math.pow(1 - p, 3))); e.target.textContent = big ? v.toLocaleString('en-US') : v; if (p < 1) requestAnimationFrame(f); })(t0);
}), { threshold: 0.6 });
$$('[data-count]').forEach((el) => cio.observe(el));

/* ---------- hover scramble on headings ---------- */
$$('.nav a,.dock a').forEach((a) => { a.dataset.text = a.textContent; a.addEventListener('pointerenter', () => { if (fine) scramble(a, 350); }); });

/* ---------- lazy heavy modules ---------- */
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200));
const snap = JSON.parse($('#hl-snap').textContent);
import('./trade.js').then((m) => m.initTrade(snap)).catch((e) => console.warn('trade', e));
if (state.webgl) {
  idle(() => {
    import('./hero3d.js').then((m) => m.initHero(snap)).catch((e) => { console.warn('hero3d', e); html.classList.add('nogl'); });
    import('./ring3d.js').then((m) => m.initRing(JSON.parse($('#partners').textContent))).catch((e) => { console.warn('ring3d', e); });
  });
} else html.classList.add('nogl');
