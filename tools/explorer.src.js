/* Kohir Layer Explorer: source. Bundled to assets/js/explorer.js by tools/build.sh (esbuild).
   Drag sideways to turn the mattress, drag up (mouse) or use the slider to pull layers apart,
   tap a layer to read what it does. */
import {
  Scene, PerspectiveCamera, WebGLRenderer, BoxGeometry, MeshStandardMaterial, Mesh, Group,
  HemisphereLight, DirectionalLight, CanvasTexture, SRGBColorSpace, Raycaster, Vector2, Color,
  PlaneGeometry, MeshBasicMaterial, ACESFilmicToneMapping, RepeatWrapping
} from 'three';

function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

function canvasTex(size, draw, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}

const TEX = {
  cover: () => canvasTex(512, (g, s) => {
    g.fillStyle = '#F6EFE3'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(20,86,56,0.45)'; g.lineWidth = 3; g.setLineDash([10, 8]);
    for (let i = -s; i < s * 2; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); g.beginPath(); g.moveTo(i + s, 0); g.lineTo(i, s); g.stroke(); }
  }, [3, 4]),
  latex: () => canvasTex(512, (g, s) => {
    g.fillStyle = '#EEE9DC'; g.fillRect(0, 0, s, s);
    for (let z = 0; z < 7; z++) { g.fillStyle = z % 2 ? 'rgba(201,167,90,0.16)' : 'rgba(255,255,255,0.05)'; g.fillRect(0, z * s / 7, s, s / 7); }
    g.fillStyle = '#b3a58a';
    for (let y = 8; y < s; y += 16) for (let x = 8 + ((y / 16) % 2) * 8; x < s; x += 16) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  }),
  supersoft: () => canvasTex(256, (g, s) => {
    const r = rng(11); g.fillStyle = '#3B3B3A'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(r() * s, r() * s, 1.5, 1.5); }
  }, [4, 5]),
  hr: () => canvasTex(256, (g, s) => {
    const r = rng(5); g.fillStyle = '#E98D79'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(150,62,48,${0.1 + r() * 0.25})`; g.beginPath(); g.arc(r() * s, r() * s, 1 + r() * 4, 0, 7); g.fill(); }
  }, [3, 4]),
  bonded: () => canvasTex(256, (g, s) => {
    const r = rng(9); g.fillStyle = '#5c5f6e'; g.fillRect(0, 0, s, s);
    const cols = ['#e2dccf', '#2f3b63', '#b23a3a', '#e3b23c', '#3c8d6a', '#8a8f9e', '#1d1f2a', '#cfd6e6', '#6aa0c8', '#c96b9b'];
    for (let i = 0; i < 2600; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.save(); g.translate(r() * s, r() * s); g.rotate(r() * 3); g.fillRect(0, 0, 2 + r() * 6, 2 + r() * 4); g.restore(); }
  }, [3, 4])
};

export function mountExplorer(host, { onSelect, onReady } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'explorer__gl';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 4.2, 12.2); camera.lookAt(0, 1.2, 0);
  scene.add(new HemisphereLight(0xf6efe3, 0x262c5a, 1.25));
  const key = new DirectionalLight(0xffe2c4, 1.7); key.position.set(4, 6, 3); scene.add(key);
  const rim = new DirectionalLight(0x9fb0ff, 0.7); rim.position.set(-5, 2, -4); scene.add(rim);

  const shadowTex = canvasTex(256, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const shadow = new Mesh(new PlaneGeometry(6.5, 7.5), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.01; scene.add(shadow);

  const group = new Group(); group.rotation.y = -0.6; scene.add(group);
  const cache = {};
  const tex = (m) => (cache[m] = cache[m] || TEX[m]());
  let meshes = [], explode = 0, explodeTarget = 0, selected = -1, yaw = -0.6, yawTarget = -0.6, dirty = true, visible = false, raf = 0;
  const W = 3.4, D = 4.6, S = 0.0125;

  function setModel(model) {
    meshes.forEach(m => { group.remove(m); m.geometry.dispose(); m.material.dispose(); });
    meshes = [];
    const stack = [{ m: 'cover', mm: 14, label: 'Quilted cover' }].concat(model.layers);
    let y = 0;
    for (let i = stack.length - 1; i >= 0; i--) {
      const L = stack[i], h = L.mm * S;
      const mat = new MeshStandardMaterial({ map: tex(L.m), roughness: 0.92, metalness: 0 });
      const mesh = new Mesh(new BoxGeometry(W, h, D), mat);
      mesh.userData = { base: y + h / 2, idx: i, order: stack.length - 1 - i };
      mesh.position.y = mesh.userData.base;
      group.add(mesh); meshes.push(mesh); y += h;
    }
    stackH = y;
    selected = -1; paintSelection(); dirty = true;
  }

  function paintSelection() {
    meshes.forEach(m => { m.material.emissive = new Color(m.userData.idx === selected ? 0x4a3608 : 0x000000); });
    dirty = true;
  }

  let stackH = 2.7, baseDist = 12;
  function resize() {
    const r = host.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    baseDist = camera.aspect < 0.9 ? 14.5 : 12.2;
    camera.updateProjectionMatrix(); dirty = true;
  }
  /* Keep the whole stack in frame as the layers lift apart. */
  function frameCamera() {
    const n = meshes.length, top = stackH + explode * 0.62 * Math.max(0, n - 1) + (selected >= 0 ? 0.4 + explode : 0) * 0.6;
    const lookY = top * 0.45;
    camera.position.set(0, 3.4 + lookY * 0.7, baseDist + explode * 1.6);
    camera.lookAt(0, lookY, 0);
  }

  function tick() {
    raf = 0;
    explode += (explodeTarget - explode) * 0.12;
    yaw += (yawTarget - yaw) * 0.12;
    if (!dragging && !reduce) yawTarget += 0.0012;
    group.rotation.y = yaw;
    const n = meshes.length;
    meshes.forEach(m => { const lift = m.userData.order; const sel = m.userData.idx === selected ? 0.18 : 0; m.position.y = m.userData.base + explode * 0.62 * lift + sel * (0.4 + explode); });
    frameCamera();
    renderer.render(scene, camera);
    if (visible) raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && visible) raf = requestAnimationFrame(tick); }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dragging = false, sx = 0, sy = 0, moved = 0, startExplode = 0;
  const ray = new Raycaster(), pt = new Vector2();
  canvas.addEventListener('pointerdown', e => { dragging = true; sx = e.clientX; sy = e.clientY; moved = 0; startExplode = explodeTarget; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    yawTarget += (e.movementX || 0) * 0.008;
    if (e.pointerType === 'mouse') { explodeTarget = Math.min(1, Math.max(0, startExplode - dy / 220)); host.dispatchEvent(new CustomEvent('explode', { detail: explodeTarget })); }
  });
  canvas.addEventListener('pointerup', e => {
    dragging = false;
    if (moved < 6) {
      const r = canvas.getBoundingClientRect();
      pt.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(pt, camera);
      const hit = ray.intersectObjects(meshes)[0];
      select(hit ? hit.object.userData.idx : -1, true);
    }
  });
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  function select(i, fromCanvas) { selected = i; paintSelection(); if (onSelect && fromCanvas) onSelect(i); start(); }

  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: '100px' });
  io.observe(host);
  const ro = new ResizeObserver(resize); ro.observe(host);
  resize();
  if (onReady) onReady();

  return {
    setModel(model) { setModel(model); start(); },
    setExplode(v) { explodeTarget = Math.min(1, Math.max(0, v)); start(); },
    select(i) { select(i, false); },
    destroy() { io.disconnect(); ro.disconnect(); renderer.dispose(); canvas.remove(); }
  };
}
