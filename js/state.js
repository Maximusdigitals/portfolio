const q = new URLSearchParams(location.search);
const mm = (s) => window.matchMedia && window.matchMedia(s).matches;
export const state = {
  reduced: mm('(prefers-reduced-motion: reduce)') && q.get('motion') !== '1',
  fine: mm('(hover: hover) and (pointer: fine)'),
  heroP: 0,
};
const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2;
const small = Math.min(innerWidth, innerHeight) < 600;
state.lite = q.has('lite') ? q.get('lite') === '1' : (weak || small);
state.webgl = q.get('webgl') !== '0' && (() => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
})();
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
// run fn only while el is on screen and tab is visible
export function whenVisible(el, onChange) {
  let vis = false;
  const upd = () => onChange(vis && !document.hidden);
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; upd(); }, { rootMargin: '120px' }).observe(el);
  document.addEventListener('visibilitychange', upd);
}
