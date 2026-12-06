import { state, clamp, whenVisible } from './state.js';
const API = 'https://api.hyperliquid.xyz/info';
const $ = (s) => document.querySelector(s);
const fmt = (n, d = 3) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const compact = (n) => n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'b' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'm' : '$' + Math.round(n).toLocaleString('en-US');
async function hl(body, ms = 8000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    if (!r.ok) throw new Error(r.status); const j = await r.json(); if (j == null) throw new Error('null'); return j;
  } finally { clearTimeout(t); }
}
const TF = { '1h': { ms: 36e5, span: 96 * 36e5 }, '1d': { ms: 864e5, span: 100 * 864e5 } };

export function initTrade(snap) {
  const cv = $('#chart'), ctx = cv.getContext('2d'), tip = $('#tip');
  const pxEl = $('#px'), chgEl = $('#chg'), src = $('#src'), dotEl = $('#livedot');
  let tf = '1h', data = { '1h': snap['1h'].slice(), '1d': snap['1d'].slice() }, live = false, reveal = state.reduced ? 1 : 0, hover = -1, W = 0, H = 0, dpr = 1, vis = false, started = false, lastPx = null, mark = null;
  const tint = { up: '#ffc52e', dn: '#ff5a47' };

  function size() {
    const r = cv.parentElement.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw();
  }
  function draw() {
    const c = data[tf]; if (!c.length || !W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const padR = W < 520 ? 52 : 64, padB = 22, padT = 8, pw = W - padR, ph = H - padB - padT, volH = ph * 0.16;
    const n = c.length; let lo = Infinity, hi = -Infinity, vmax = 0;
    for (const k of c) { lo = Math.min(lo, k[3]); hi = Math.max(hi, k[2]); vmax = Math.max(vmax, k[5]); }
    const padp = (hi - lo) * 0.08; lo -= padp; hi += padp;
    const Y = (p) => padT + (1 - (p - lo) / (hi - lo)) * (ph - volH * 0.6);
    const step = pw / n, bw = Math.max(1.5, step * 0.64);
    ctx.font = '11px "DM Mono",monospace'; ctx.textBaseline = 'middle';
    // grid
    ctx.strokeStyle = 'rgba(244,239,227,.07)'; ctx.fillStyle = 'rgba(160,154,138,.9)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const p = lo + (hi - lo) * (i / 4), y = Math.round(Y(p)) + .5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(pw, y); ctx.stroke(); ctx.textAlign = 'left'; ctx.fillText(p.toFixed(2), pw + 8, y); }
    // time labels
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const every = Math.ceil(n / (W < 520 ? 3 : 8));
    for (let i = 0; i < n; i += every) { const d = new Date(c[i][0]); const lb = tf === '1d' ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + String(d.getHours()).padStart(2, '0') + ':00'; ctx.fillText(lb, i * step + step / 2, H - 5); }
    const shown = Math.max(1, Math.floor(n * reveal + 0.0001));
    for (let i = 0; i < shown; i++) {
      const [t, o, h, l, cl, v] = c[i], x = i * step + step / 2, up = cl >= o, col = up ? tint.up : tint.dn;
      // volume
      ctx.globalAlpha = 0.22; ctx.fillStyle = col; const vh = (v / vmax) * volH; ctx.fillRect(x - bw / 2, padT + ph - vh, bw, vh);
      ctx.globalAlpha = hover === i ? 1 : 0.95; ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, Y(h)); ctx.lineTo(Math.round(x) + .5, Y(l)); ctx.stroke();
      const y1 = Y(Math.max(o, cl)), y2 = Y(Math.min(o, cl)), bh = Math.max(1.5, y2 - y1);
      if (up) ctx.fillRect(x - bw / 2, y1, bw, bh); else { ctx.globalAlpha *= 0.9; ctx.fillRect(x - bw / 2, y1, bw, bh); }
    }
    ctx.globalAlpha = 1;
    // last price line
    if (shown >= n) {
      const last = c[n - 1][4], y = Y(last), up = last >= c[n - 1][1];
      ctx.setLineDash([4, 4]); ctx.strokeStyle = up ? tint.up : tint.dn; ctx.globalAlpha = .7; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(pw, y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.fillStyle = up ? tint.up : tint.dn; ctx.fillRect(pw + 2, y - 9, padR - 2, 18); ctx.fillStyle = '#120d00'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(last.toFixed(2), pw + 6, y + .5);
    }
    // crosshair
    if (hover >= 0 && hover < shown) {
      const x = hover * step + step / 2; ctx.strokeStyle = 'rgba(255,224,138,.5)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke(); ctx.setLineDash([]);
    }
    cv._geo = { step, n, pw };
  }
  // self-drawing reveal
  function play() {
    if (state.reduced) { reveal = 1; draw(); return; }
    reveal = 0; const t0 = performance.now(), D = 1700;
    (function f(now) { const p = clamp((now - t0) / D); reveal = 1 - Math.pow(1 - p, 3); draw(); if (p < 1) requestAnimationFrame(f); })(t0);
  }
  // hover / touch scrub
  function scrub(e) {
    const g = cv._geo; if (!g) return; const r = cv.getBoundingClientRect(); const x = e.clientX - r.left;
    const i = Math.floor(x / g.step); if (i < 0 || i >= g.n) { hover = -1; tip.hidden = true; draw(); return; }
    hover = i; const k = data[tf][i], d = new Date(k[0]); draw();
    tip.hidden = false;
    tip.innerHTML = `${d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: tf === '1h' ? '2-digit' : undefined, minute: tf === '1h' ? '2-digit' : undefined })}<br>o ${k[1].toFixed(3)} · h ${k[2].toFixed(3)}<br>l ${k[3].toFixed(3)} · c ${k[4].toFixed(3)}`;
    const tx = clamp(x + 14, 0, r.width - tip.offsetWidth - 4); tip.style.left = tx + 'px'; tip.style.top = '8px';
  }
  cv.addEventListener('pointermove', scrub); cv.addEventListener('pointerleave', () => { hover = -1; tip.hidden = true; draw(); });

  function setPrice(p, flash = true) {
    if (lastPx != null && flash && p !== lastPx) { pxEl.classList.remove('up', 'dn'); void pxEl.offsetWidth; pxEl.classList.add(p > lastPx ? 'up' : 'dn'); }
    lastPx = p; pxEl.textContent = '$' + fmt(p); $('#s-mark').textContent = '$' + fmt(p);
    document.querySelectorAll('[data-livepx]').forEach((el) => el.textContent = 'HYPE $' + fmt(p, 2));
  }
  function setChange(pct) { chgEl.textContent = (pct >= 0 ? '▲ +' : '▼ ') + pct.toFixed(2) + '% 24h'; chgEl.className = 'chg mono ' + (pct >= 0 ? 'up' : 'dn'); }
  function fromSnapshot() {
    const h = data['1h'], last = h[h.length - 1][4], back = h[Math.max(0, h.length - 25)][4];
    setPrice(last, false); setChange((last / back - 1) * 100);
    $('#s-fund').textContent = '—'; $('#s-vol').textContent = '—'; $('#s-oi').textContent = '—';
  }
  fromSnapshot();

  async function loadCandles(which) {
    const j = await hl({ type: 'candleSnapshot', req: { coin: 'HYPE', interval: which, startTime: Date.now() - TF[which].span } });
    const arr = j.map((c) => [c.t, +c.o, +c.h, +c.l, +c.c, Math.round(+c.v)]);
    if (arr.length > 10) { data[which] = arr; return true; } return false;
  }
  async function loadCtx() {
    const [meta, ctxs] = await hl({ type: 'metaAndAssetCtxs' });
    const i = meta.universe.findIndex((u) => u.name === 'HYPE'); if (i < 0) throw new Error('no HYPE');
    const c = ctxs[i], m = +c.markPx;
    mark = m; setPrice(m); setChange((m / +c.prevDayPx - 1) * 100);
    $('#s-fund').textContent = (+c.funding * 100).toFixed(4) + '%'; $('#s-vol').textContent = compact(+c.dayNtlVlm); $('#s-oi').textContent = compact(+c.openInterest * m);
  }
  async function tickMids() {
    const mids = await hl({ type: 'allMids' }); const p = +mids.HYPE; if (!p) return;
    setPrice(p);
    for (const k of Object.keys(data)) { const arr = data[k], l = arr[arr.length - 1]; if (Date.now() < l[0] + TF[k].ms * 1.01) { l[4] = p; l[2] = Math.max(l[2], p); l[3] = Math.min(l[3], p); } }
    if (reveal >= 1) draw();
    markLive();
  }
  function markLive() { live = true; dotEl.classList.add('on'); src.textContent = 'live · updated ' + new Date().toLocaleTimeString('en-GB'); }
  async function go(attempt = 0) {
    try {
      const ok = await loadCandles('1h'); if (ok) { data['1d'] = data['1d']; }
      await loadCtx(); markLive();
      if (reveal >= 1) draw();
      loadCandles('1d').catch(() => {});
    } catch (e) { if (attempt < 3) setTimeout(() => go(attempt + 1), 12000 * (attempt + 1)); src.textContent = 'snapshot · ' + new Date(snap.asof).toLocaleString('en-GB', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · live feed unavailable'; return; }
    let busy = false;
    setInterval(async () => { if (!vis || document.hidden || busy) return; busy = true; try { await tickMids(); } catch (e) { dotEl.classList.remove('on'); } busy = false; }, 6000);
    setInterval(() => { if (vis && !document.hidden) loadCtx().catch(() => {}); }, 45000);
  }
  document.querySelectorAll('.tf button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tf button').forEach((x) => x.setAttribute('aria-selected', x === b)); tf = b.dataset.tf; hover = -1; tip.hidden = true; play();
  }));
  go();
  new ResizeObserver(size).observe(cv.parentElement);
  whenVisible($('#term'), (v) => {
    vis = v;
    if (v && !started) { started = true; size(); play(); }
  });
}
