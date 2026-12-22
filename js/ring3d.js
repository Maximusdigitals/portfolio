import * as THREE from '../assets/vendor/three.module.min.js';
import { state, clamp, whenVisible } from './state.js';

export async function initRing(partners) {
  const canvas = document.getElementById('ringCanvas'), stage = canvas.parentElement, lite = state.lite, reduced = state.reduced;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  try { await Promise.race([document.fonts.load('800 56px Bricolage'), new Promise((r) => setTimeout(r, 1200))]); await document.fonts.load('400 20px "DM Mono"'); } catch (e) {}

  const ring = new THREE.Group(); scene.add(ring);
  const PW = 2.5, PH = 1.5, plates = [];
  // widen the ring as partners are added so plates keep their gap (3.3 fits the original six)
  const RAD = Math.max(3.3, (PW + 0.8) / (2 * Math.sin(Math.PI / Math.max(partners.length, 3))));
  function plateTex(p, feat) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 384; const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 640, 384);
    if (feat) { bg.addColorStop(0, '#ffe08a'); bg.addColorStop(1, '#e8a812'); } else { bg.addColorStop(0, '#17140d'); bg.addColorStop(1, '#0b0a0d'); }
    g.fillStyle = bg; const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }; rr(0, 0, 640, 384, 34); g.fill();
    g.lineWidth = 5; g.strokeStyle = feat ? '#7a5200' : 'rgba(255,197,46,.75)'; rr(10, 10, 620, 364, 28); g.stroke();
    g.fillStyle = feat ? '#2a1a00' : '#ffc52e'; g.font = '400 26px "DM Mono", monospace'; g.textBaseline = 'alphabetic';
    g.fillText(feat ? 'CURRENT ROLE' : 'PARTNERSHIP', 42, 78);
    g.fillStyle = feat ? '#120d00' : '#f4efe3'; let fs = 92; g.font = `800 ${fs}px Bricolage, Arial Black, sans-serif`;
    while (g.measureText(p.n).width > 560 && fs > 40) { fs -= 4; g.font = `800 ${fs}px Bricolage, Arial Black, sans-serif`; }
    g.fillText(p.n, 40, 220);
    g.fillStyle = feat ? '#3b2600' : '#a09a8a'; g.font = '400 25px "DM Mono", monospace';
    const role = p.r.replace('promo partnership', 'promo partner'); const parts = role.split(' · ');
    parts.forEach((t, i) => g.fillText(t, 42, 288 + i * 36));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  partners.forEach((p, i) => {
    const m = new THREE.MeshBasicMaterial({ map: plateTex(p, i === 0), transparent: true, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), m), a = i / partners.length * Math.PI * 2;
    mesh.position.set(Math.sin(a) * RAD, 0, Math.cos(a) * RAD); mesh.rotation.y = a; mesh.userData = { p, a, base: 1 };
    ring.add(mesh); plates.push(mesh);
  });
  // gold hoops
  const hoopMat = new THREE.MeshBasicMaterial({ color: 0xffc52e, transparent: true, opacity: .8, toneMapped: false });
  for (const y of [-1.25, 1.25]) { const h = new THREE.Mesh(new THREE.TorusGeometry(RAD + .02, 0.018, 8, 160), hoopMat); h.rotation.x = Math.PI / 2; h.position.y = y; ring.add(h); }
  const floor = new THREE.Mesh(new THREE.RingGeometry(1.2, RAD + .6, 96), new THREE.MeshBasicMaterial({ color: 0xffc52e, transparent: true, opacity: .07, side: THREE.DoubleSide, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; scene.add(floor);
  // small orbiting sparks
  const SN = lite ? 40 : 110, sp = new Float32Array(SN * 3); for (let i = 0; i < SN; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 5; sp[i * 3] = Math.sin(a) * r; sp[i * 3 + 1] = (Math.random() - .5) * 4; sp[i * 3 + 2] = Math.cos(a) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffd36a, size: .045, transparent: true, opacity: .7, depthWrite: false })); scene.add(sparks);

  let W = 1, H = 1;
  function resize() { const r = stage.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); cam.aspect = W / H; const wide = cam.aspect > 1.1; const zoom = RAD / 3.3; cam.position.set(0, 1.5 * zoom, (wide ? 10.6 : 13.5) * zoom); cam.lookAt(0, -0.1, 0); cam.updateProjectionMatrix(); if (reduced) draw(0.016); }
  /* interaction */
  let rot = 0.5, vel = reduced ? 0 : 0.25, drag = false, lx = 0, moved = 0, hov = null, tNow = 0, px = 0, py = 0;
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function pick(e) { const r = canvas.getBoundingClientRect(); nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)); ray.setFromCamera(nd, cam); const hit = ray.intersectObjects(plates)[0]; return hit && facing(hit.object) > 0.15 ? hit.object : null; }
  const wp = new THREE.Vector3(), wn = new THREE.Vector3();
  function facing(m) { m.getWorldPosition(wp); wn.set(0, 0, 1).transformDirection(m.matrixWorld); return wn.dot(cam.position.clone().sub(wp).normalize()); }
  canvas.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) { const dx = e.clientX - lx; lx = e.clientX; moved += Math.abs(dx); rot += dx * 0.008; vel = dx * 0.008 * 60; }
    else { hov = pick(e); canvas.style.cursor = hov && hov.userData.p.u ? 'pointer' : 'grab'; const r = canvas.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - .5); py = ((e.clientY - r.top) / r.height - .5); }
  });
  const up = (e) => { if (!drag) return; drag = false; canvas.classList.remove('drag'); if (moved < 6) { const o = pick(e); if (o && o.userData.p.u) window.open(o.userData.p.u, '_blank', 'noopener'); } if (reduced) vel = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = false; canvas.classList.remove('drag'); });
  canvas.addEventListener('pointerleave', () => { hov = null; });

  function draw(dt) {
    tNow += dt;
    if (!drag) { const auto = reduced ? 0 : (hov ? 0.04 : 0.28); vel += (auto - vel) * Math.min(1, dt * (Math.abs(vel) > 1 ? 1.4 : 2.2)); rot += vel * dt; }
    ring.rotation.y = rot; ring.position.y = Math.sin(tNow * 0.9) * 0.08;
    scene.rotation.x = py * 0.15; scene.rotation.y = px * 0.18;
    plates.forEach((m) => { const f = facing(m); const t = clamp((f + .2) / 1.0); m.material.opacity = 0.07 + 0.93 * t; const s = m === hov ? 1.1 : 1; m.scale.x += (s - m.scale.x) * .18; m.scale.y = m.scale.x; });
    sparks.rotation.y = tNow * .05;
    renderer.render(scene, cam);
  }
  let running = false, last = 0;
  function loop(now) { if (!running) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; draw(dt); }
  new ResizeObserver(resize).observe(stage); resize();
  if (reduced) { draw(.016); canvas.addEventListener('pointermove', () => draw(.016)); }
  else whenVisible(stage, (v) => { if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!v) running = false; });
}
