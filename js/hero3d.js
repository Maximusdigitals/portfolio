import * as THREE from '../assets/vendor/three.module.min.js';
import { state, clamp, lerp, smooth, whenVisible } from './state.js';

export function initHero(snap) {
  const canvas = document.getElementById('heroCanvas'), stick = canvas.parentElement, track = document.getElementById('heroTrack');
  const lite = state.lite, reduced = state.reduced;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { document.documentElement.classList.add('nogl'); return; }
  let dprCap = lite ? 1.25 : 1.75;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060608, lite ? 0.05 : 0.036);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 120);

  /* environment for the gold: a tiny studio of emissive panels, baked once */
  {
    const pm = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
    env.background = new THREE.Color(0x050403);
    const panel = (w, h, col, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col[0], col[1], col[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel(12, 5, [5, 4.2, 2.6], 5, 7, 4); panel(4, 12, [3.2, 2.2, .8], -8, 1, 2); panel(14, 3, [1.2, 1, .7], 0, -6, 3); panel(8, 8, [.6, .5, .4], 0, 2, -9);
    scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
  }
  scene.add(new THREE.AmbientLight(0xffe2a0, 0.25));
  const key = new THREE.PointLight(0xffc52e, 40, 30, 2); key.position.set(3, 3, 5); scene.add(key);

  /* ---- coin with the avatar ---- */
  const coinRoot = new THREE.Group(), coinSpin = new THREE.Group(); coinRoot.add(coinSpin); scene.add(coinRoot);
  const mkTex = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); draw(g, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const face = (g, S) => { const gr = g.createRadialGradient(S * .4, S * .35, 20, S / 2, S / 2, S * .6); gr.addColorStop(0, '#ffe9a8'); gr.addColorStop(.6, '#e8aa14'); gr.addColorStop(1, '#8a5a00'); g.fillStyle = gr; g.fillRect(0, 0, S, S); g.strokeStyle = 'rgba(80,45,0,.55)'; g.lineWidth = 10; g.beginPath(); g.arc(S / 2, S / 2, S * .46, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, S * .41, 0, 7); g.stroke(); };
  const topTex = mkTex((g, S) => face(g, S));
  const botTex = mkTex((g, S) => { face(g, S); g.fillStyle = '#3a2400'; g.textAlign = 'center'; g.font = '800 120px Bricolage, Arial Black, sans-serif'; g.fillText('VOID', S / 2, S * .48); g.fillText('.hl', S / 2, S * .66); g.font = '24px DM Mono, monospace'; g.fillText('TRADER · KOL · BUILDER', S / 2, S * .8); });
  for (const t of [topTex, botTex]) { t.center.set(.5, .5); }
  botTex.rotation = Math.PI / 2; topTex.rotation = Math.PI / 2;
  const img = new Image(); img.onload = () => { const c = topTex.image, g = c.getContext('2d'), S = 512; g.save(); g.beginPath(); g.arc(S / 2, S / 2, S * .385, 0, 7); g.clip(); g.fillStyle = '#050403'; g.fillRect(0, 0, S, S); g.drawImage(img, S * .115, S * .115, S * .77, S * .77); g.restore(); topTex.needsUpdate = true; if (reduced) renderOnce(); }; img.src = 'assets/pfp.jpg';
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc52e, metalness: 1, roughness: 0.28 });
  const R = 1.35, T = 0.2;
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, lite ? 40 : 72), [goldMat, new THREE.MeshStandardMaterial({ map: topTex, metalness: .75, roughness: .35 }), new THREE.MeshStandardMaterial({ map: botTex, metalness: .75, roughness: .35 })]);
  cyl.rotation.x = Math.PI / 2; coinSpin.add(cyl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.075, 14, lite ? 48 : 96), goldMat); coinSpin.add(rim);

  /* ---- candlestick field from real HYPE candles ---- */
  const C = lite ? 22 : 40, ROWS = lite ? 5 : 9, N = C * ROWS, series = snap['1h'];
  let lo = Infinity, hi = -Infinity; for (const k of series) { lo = Math.min(lo, k[3]); hi = Math.max(hi, k[2]); }
  const nrm = (p) => (p - lo) / (hi - lo);
  const BASE = -2.5, AMP = 3.0, DX = lite ? 0.78 : 0.44, DZ = 1.9;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .45, roughness: .3, envMapIntensity: 1.5 });
  const wickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .4, roughness: .5 });
  const bodies = new THREE.InstancedMesh(box, bodyMat, N), wicks = new THREE.InstancedMesh(box, wickMat, N);
  const cols = { up: new THREE.Color(0xffc52e), dn: new THREE.Color(0xff5a47) }, tmp = new THREE.Color();
  const cell = []; let ii = 0;
  for (let r = 0; r < ROWS; r++) for (let j = 0; j < C; j++) {
    const idx = (Math.floor(j / (C - 1) * (series.length - 1)) + r * 9) % series.length, [, o, h, l, c] = series[idx];
    const amp = 1 - r * 0.045, up = c >= o;
    const yMid = BASE + ((nrm(o) + nrm(c)) / 2) * AMP * amp, bodyH = Math.max(Math.abs(nrm(c) - nrm(o)) * AMP * amp * 1.5, 0.06);
    const wy = BASE + ((nrm(h) + nrm(l)) / 2) * AMP * amp, wh = Math.max((nrm(h) - nrm(l)) * AMP * amp, 0.08);
    const x = (j - (C - 1) / 2) * DX, z = -1.2 - r * DZ;
    cell.push({ x, z, yMid, bodyH, wy, wh, lift: 0 });
    tmp.copy(up ? cols.up : cols.dn).multiplyScalar(1.7 - r * 0.07); bodies.setColorAt(ii, tmp); wicks.setColorAt(ii, tmp); ii++;
  }
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wicks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(bodies, wicks);
  const grid = new THREE.GridHelper(60, 60, 0x7a5600, 0x24190a); grid.position.set(0, BASE - 0.05, -14); grid.material.transparent = true; grid.material.opacity = .55; scene.add(grid);

  /* dust */
  const DN = lite ? 120 : 360, dpos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dpos[i * 3] = (Math.random() - .5) * 26; dpos[i * 3 + 1] = (Math.random() - .3) * 9; dpos[i * 3 + 2] = 6 - Math.random() * 34; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffd36a, size: 0.05, transparent: true, opacity: .75, depthWrite: false, sizeAttenuation: true })); scene.add(dust);

  /* ---- layout & camera path ---- */
  let W = 1, H = 1, portrait = false;
  function resize() {
    const r = stick.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false); cam.aspect = W / H; portrait = cam.aspect < 0.85; cam.fov = portrait ? 52 : 38; cam.updateProjectionMatrix();
    if (reduced) renderOnce();
  }
  const KF = () => portrait
    ? [{ c: [0, 0.4, 10.5], l: [0, -0.2, 0], coin: [0, 1.5, 0, .82] }, { c: [-1, -1.0, 4.2], l: [0, -1.7, -8], coin: [1.6, 2.5, -2, .5] }, { c: [1.6, 0.1, -8], l: [0, -1.5, -22], coin: [0.8, 1.4, -11, .55] }]
    : [{ c: [0, 0.35, 8.4], l: [0.4, -0.3, 0], coin: [2.5, 0.9, 0, 1] }, { c: [-1.8, -0.9, 3.6], l: [0.5, -1.6, -8], coin: [3.3, 1.8, -2, .6] }, { c: [2.6, 0.15, -8.5], l: [0, -1.4, -24], coin: [1.6, 1.0, -12.5, .7] }];
  const lookV = new THREE.Vector3(), tgt = { x: 0, y: 0 }, pn = { x: 0, y: 0 }; let sp = 0, tNow = 0, lastMove = -9;
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BASE), hit = new THREE.Vector3(), ndc = new THREE.Vector2();

  stick.addEventListener('pointermove', (e) => { const r = stick.getBoundingClientRect(); tgt.x = (e.clientX - r.left) / r.width * 2 - 1; tgt.y = -((e.clientY - r.top) / r.height * 2 - 1); lastMove = tNow; }, { passive: true });
  stick.addEventListener('pointerleave', () => { lastMove = -9; });

  function frame(dt) {
    tNow += dt;
    // idle drift so touch / still pointers still move
    if (tNow - lastMove > 2.2) { tgt.x = Math.sin(tNow * .45) * .45; tgt.y = Math.cos(tNow * .33) * .25; }
    pn.x += (tgt.x - pn.x) * Math.min(1, dt * 4); pn.y += (tgt.y - pn.y) * Math.min(1, dt * 4);
    sp += (state.heroP - sp) * Math.min(1, dt * 5);
    const k = KF(), p = clamp(sp), seg = p < .5 ? 0 : 1, f = smooth(p < .5 ? p * 2 : (p - .5) * 2), a = k[seg], b = k[seg + 1];
    const L = (u, v, i) => lerp(u[i], v[i], f);
    cam.position.set(L(a.c, b.c, 0) + pn.x * 0.9, L(a.c, b.c, 1) + pn.y * 0.4, L(a.c, b.c, 2));
    lookV.set(L(a.l, b.l, 0), L(a.l, b.l, 1), L(a.l, b.l, 2)); cam.lookAt(lookV);
    // coin
    const cx = L(a.coin, b.coin, 0), cy = L(a.coin, b.coin, 1), cz = L(a.coin, b.coin, 2), cs = L(a.coin, b.coin, 3);
    coinRoot.position.set(cx, cy + Math.sin(tNow * 1.3) * 0.12, cz); coinRoot.scale.setScalar(cs);
    coinSpin.rotation.y = reduced ? 0.45 : tNow * 0.7 + pn.x * 0.9 + p * 6; coinSpin.rotation.x = -pn.y * 0.5 + 0.1; coinSpin.rotation.z = Math.sin(tNow * .6) * .06;
    key.position.set(cx + 2, cy + 3, cz + 4);
    // pointer -> point on candle floor
    ndc.set(pn.x, pn.y); ray.setFromCamera(ndc, cam); const got = ray.ray.intersectPlane(plane, hit);
    for (let i = 0; i < N; i++) {
      const c = cell[i]; let tl = 0;
      if (got) { const dx = c.x - hit.x, dz = c.z - hit.z, d2 = dx * dx + dz * dz; tl = Math.exp(-d2 / 5.5) * 1.15; }
      c.lift += (tl - c.lift) * Math.min(1, dt * 7);
      const wave = reduced ? 0 : Math.sin(tNow * 1.1 + c.x * .35 + c.z * .5) * 0.07;
      const y = c.yMid + c.lift + wave, bw = lite ? 0.3 : 0.2;
      pos.set(c.x, y, c.z); sc.set(bw, c.bodyH, bw); mat4.compose(pos, q, sc); bodies.setMatrixAt(i, mat4);
      pos.set(c.x, c.wy + c.lift + wave, c.z); sc.set(0.028, c.wh, 0.028); mat4.compose(pos, q, sc); wicks.setMatrixAt(i, mat4);
    }
    bodies.instanceMatrix.needsUpdate = true; wicks.instanceMatrix.needsUpdate = true;
    dust.rotation.y = tNow * 0.012 + pn.x * 0.05; dust.position.y = -pn.y * 0.2;
    renderer.render(scene, cam);
  }
  function renderOnce() { frame(0.016); }

  /* run only when on screen; adapt pixel ratio if slow */
  let running = false, last = 0, slow = 0, n = 0;
  function loop(now) {
    if (!running) return; requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; frame(dt);
    if (++n > 30 && n < 150) { slow += dt > 0.032 ? 1 : 0; if (n === 149 && slow > 60 && dprCap > 1) { dprCap = 1; renderer.setPixelRatio(1); renderer.setSize(W, H, false); } }
  }
  new ResizeObserver(resize).observe(stick); resize();
  if (reduced) { renderOnce(); addEventListener('scroll', () => renderOnce(), { passive: true }); }
  else whenVisible(track, (v) => { if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!v) running = false; });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.add('nogl'); });
  window.__hero = { renderer, scene };
}
