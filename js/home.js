// Homepage 3D scenes (the crane hero lives in hero.js):
//  02 Hall      — 3D steel hall assembles with scroll; bottom panel slides sideways; camera flies through
//  04 Time-lapse — same site rendered at 5 stages, crossfaded by scroll, with a day counter
import * as THREE from 'three';
import { buildHall, buildSite, DIM } from './hall.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function progressOf(el) {
  const r = el.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return total > 0 ? clamp(-r.top / total) : 0;
}
function inView(el, margin = 0) {
  const r = el.getBoundingClientRect();
  return r.bottom > -margin && r.top < window.innerHeight + margin;
}

// =====================================================================
// 02 · 3D STEEL HALL
// =====================================================================
function createHall() {
  const sec = document.querySelector('.hall');
  if (!sec) return null;
  const pin = sec.querySelector('.hall-pin');
  const canvas = sec.querySelector('.hall-canvas');
  const panel = sec.querySelector('.hall-panel');
  const hud = sec.querySelector('.hall-hud');
  const fade = sec.querySelector('.hall-fade');
  const caption = sec.querySelector('.fly-caption');
  const phaseN = sec.querySelector('.phase-n');
  const phaseName = sec.querySelector('.phase-name');
  const viewport = sec.querySelector('.stage-viewport');
  const track = sec.querySelector('.stage-track');
  const cards = [...sec.querySelectorAll('.stage-card')];
  const meters = cards.map((c) => c.querySelector('.meter i'));
  const marquee = sec.querySelector('.marquee-track');
  const names = ['Themelet', 'Kolonat', 'Trarët', 'Rrinat', 'Lidhjet', 'Mbulesa'];
  const PH = [[0, 0.13], [0.13, 0.3], [0.3, 0.46], [0.46, 0.62], [0.62, 0.76], [0.76, 1]];
  let trackMax = 0, marqueeW = 0, dirty = true, last = -1;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    sec.classList.add('no-webgl');
    return {
      sec,
      layout() { trackMax = Math.max(0, track.scrollWidth - viewport.clientWidth); marqueeW = marquee.scrollWidth; },
      update(p) { panelUpdate(p, 0, clamp(p / 0.6)); },
    };
  }
  const mobile = window.innerWidth < 760;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const BG = 0xececea;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 110, 260);

  const H = buildHall();
  scene.add(H.root);
  // Only the far side gets cladding here, so the frames stay readable; no gables (the camera flies in).
  [...H.parts.gables, ...H.parts.trims, ...H.parts.door].forEach((m) => (m.visible = false));
  const cladding = [...H.parts.roofSheets, ...H.parts.wallSheets].filter((m) => {
    const keep = m.userData.side < 0;
    if (!keep) m.visible = false;
    return keep;
  });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.12;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(240, 40, 0xc9c9c4, 0xd6d6d2);
  grid.position.y = -0.13;
  scene.add(grid);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd4d4cf, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-32, 55, 38);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 160 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);

  const groups = [
    [[...H.parts.slab, ...H.parts.foundations], -1.6],
    [H.parts.columns, 9],
    [H.parts.rafters, 8],
    [[...H.parts.purlins, ...H.parts.girts], 6],
    [H.parts.bracing, 6],
    [cladding.sort((a, b) => a.userData.order - b.userData.order), 5],
  ];
  const phases = groups.map(([items, dy], i) => ({ items, dy, s: PH[i][0], e: PH[i][1] }));

  function assemble(a) {
    for (const ph of phases) {
      const n = ph.items.length;
      const span = ph.e - ph.s;
      ph.items.forEach((m, i) => {
        const st = ph.s + span * 0.62 * (n > 1 ? i / (n - 1) : 0);
        const t = clamp((a - st) / (span * 0.38));
        m.visible = t > 0;
        m.position.y = m.userData.base.y + (1 - easeOut(t)) * ph.dy;
      });
    }
  }

  let W = 1, Hh = 1;
  function layout() {
    W = pin.clientWidth; Hh = pin.clientHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
    camera.updateProjectionMatrix();
    trackMax = Math.max(0, track.scrollWidth - viewport.clientWidth);
    marqueeW = marquee.scrollWidth;
    dirty = true;
  }

  const vPos = new THREE.Vector3(), vTgt = new THREE.Vector3();
  const BOX = [];
  for (const x of [-13.5, 13.5]) for (const y of [-0.4, 10.4]) for (const z of [-23.6, 23.6]) BOX.push(new THREE.Vector3(x, y, z));
  const tmp = new THREE.Vector3();
  let viewShift = 0;
  // Phones: find the distance at which the whole hall fits between the header and the dark panel,
  // then shift the picture so the hall sits in the middle of that free area.
  function fitPortrait(a, pos, tgt) {
    const az = lerp(0.18, 0.5, a), el = 0.5;
    const C = new THREE.Vector3(0, 5, 0);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const panelTop = panel.getBoundingClientRect().top - pin.getBoundingClientRect().top;
    const topPx = 76;                                   // below the fixed header
    const yMax = 1 - (2 * topPx) / Hh, yMin = 1 - (2 * panelTop) / Hh;
    const m = 0.9;
    let d = 90, ext;
    camera.fov = 38;
    camera.clearViewOffset();
    for (let it = 0; it < 4; it++) {
      camera.position.copy(C).addScaledVector(dir, d); camera.lookAt(C); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      ext = [1, -1, 1, -1];
      for (const p of BOX) { tmp.copy(p).project(camera); ext[0] = Math.min(ext[0], tmp.x); ext[1] = Math.max(ext[1], tmp.x); ext[2] = Math.min(ext[2], tmp.y); ext[3] = Math.max(ext[3], tmp.y); }
      const needH = (ext[3] - ext[2]) / ((yMax - yMin) * m), needW = (ext[1] - ext[0]) / (2 * m);
      d *= Math.max(needH, needW);
    }
    pos.copy(camera.position); tgt.copy(C);
    const dy = (yMin + yMax) / 2 - (ext[2] + ext[3]) / 2;
    viewShift = (dy * Hh) / 2;
  }
  function orbitPose(a, pos, tgt) {
    const aspect = W / Hh;
    const portrait = aspect < 1;
    if (portrait) { fitPortrait(a, pos, tgt); return; }
    viewShift = 0;
    const az = portrait ? lerp(0.12, 0.42, a) : lerp(0.6, 1.02, a);
    const R = portrait ? Math.max(95, 50 / (2 * Math.tan((19 * Math.PI) / 180) * aspect)) : Math.max(84, 84 * (1.45 / aspect));
    const camH = portrait ? R * 0.36 : 30;
    pos.set(Math.sin(az) * R, camH, Math.cos(az) * R);
    // Aim below the hall so it sits in the top half of the screen (the dark panel covers the bottom half)
    const down = Math.atan2(camH - 4, R) + (portrait ? 0.11 : 0.155);
    tgt.set(0, camH - R * Math.tan(down), 0);
  }

  function panelUpdate(p, q, a) {
    // phase + cards
    let idx = 0, local = 0;
    PH.forEach(([s0, e0], i) => { if (a >= s0) { idx = i; local = clamp((a - s0) / (e0 - s0)); } });
    phaseN.textContent = String(idx + 1).padStart(2, '0');
    phaseName.textContent = names[idx];
    cards.forEach((c, i) => c.classList.toggle('active', i === idx));
    meters.forEach((m, i) => (m.style.width = (i < idx ? 100 : i === idx ? local * 100 : 0) + '%'));
    if (window.innerWidth < 760) {
      // phones: one whole card at a time, snapped to the current phase
      const step = cards[0].offsetWidth + 14;
      track.style.transform = `translate3d(${-Math.min(idx * step, trackMax)}px,0,0)`;
    } else {
      const f = (idx + local) / 6;
      track.style.transform = `translate3d(${-f * trackMax}px,0,0)`;
    }
    marquee.style.transform = `translate3d(${-p * marqueeW * 0.42}px,0,0)`;
    const out = ease(clamp(q / 0.24));
    panel.style.transform = `translate3d(0,${out * 102}%,0)`;
    hud.style.opacity = String(1 - clamp(q / 0.18));
    caption.style.opacity = String(smooth(0.6, 0.7, q) * (1 - smooth(0.84, 0.92, q)));
    caption.style.transform = `translate(-50%,-50%) scale(${lerp(0.94, 1.04, clamp((q - 0.6) / 0.32))})`;
    const fd = smooth(0.88, 0.995, q);
    fade.style.opacity = String(fd);
    const forced = fd > 0.5 ? '1' : '';
    if (document.body.dataset.forceDark !== forced) {
      document.body.dataset.forceDark = forced;
      window.dispatchEvent(new Event('gk:header'));
    }
  }

  function update(p) {
    if (reduced) p = Math.min(p, 0.6); // no fly-through for reduced motion
    const a = clamp(p / 0.6);
    const q = clamp((p - 0.62) / 0.38);
    panelUpdate(p, q, a);
    if (!dirty && Math.abs(p - last) < 1e-5) return;
    last = p; dirty = false;

    assemble(a);
    orbitPose(a, vPos, vTgt);
    let fov = 38;
    if (q > 0) {
      const { length: Lh } = DIM;
      const k1 = ease(clamp(q / 0.32));
      const k2 = clamp((q - 0.32) / 0.68);
      if (q <= 0.32) {
        vPos.lerp(new THREE.Vector3(0, 4.4, Lh / 2 + 26), k1);
        vTgt.lerp(new THREE.Vector3(0, 4.4, 0), k1);
      } else {
        const z = lerp(Lh / 2 + 26, -Lh / 2 - 34, k2 * k2 * (3 - 2 * k2) * 0.35 + k2 * 0.65);
        vPos.set(0, 4.4, z);
        vTgt.set(0, 4.4, z - 30);
        fov = lerp(38, 64, smooth(0, 0.6, k2));
      }
    }
    camera.fov = fov;
    const shift = viewShift * (1 - ease(clamp(q / 0.32)));
    if (Math.abs(shift) > 0.5) camera.setViewOffset(W, Hh, 0, shift, W, Hh); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.position.copy(vPos);
    camera.lookAt(vTgt);
    renderer.render(scene, camera);
    if (!sec.classList.contains('ready')) sec.classList.add('ready');
  }

  return { sec, layout, update };
}

// =====================================================================
// 04 · TIME-LAPSE (5 stages of the same site, rendered once, then crossfaded)
// =====================================================================
const SKIES = [
  { top: '#86acd6', bot: '#efe4d3', sun: [-70, 38, 40], col: 0xffe0bd, I: 2.6, hemi: 1.25, exp: 1.0, win: 0 },
  { top: '#5a93cf', bot: '#dbe6ee', sun: [-30, 80, 45], col: 0xffffff, I: 3.0, hemi: 1.35, exp: 1.0, win: 0 },
  { top: '#4c89cf', bot: '#d6e4f0', sun: [25, 90, 35], col: 0xffffff, I: 3.1, hemi: 1.35, exp: 1.0, win: 0 },
  { top: '#6a8fc0', bot: '#f2d6b4', sun: [70, 42, 22], col: 0xffd3a0, I: 2.6, hemi: 1.1, exp: 1.0, win: 0 },
  { top: '#1c2b48', bot: '#e39a63', sun: [90, 9, -20], col: 0xff9a5c, I: 1.1, hemi: 0.42, exp: 1.15, win: 1.6 },
];

function skyTexture(top, bot) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(0.62, bot); g.addColorStop(1, bot);
  x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function renderStages() {
  const portrait = window.innerWidth / window.innerHeight < 0.9;
  const small = window.innerWidth < 760;
  const W = portrait ? (small ? 820 : 1000) : 1800;
  const Hh = portrait ? (small ? 1312 : 1600) : 1012;
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, Hh, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const H = buildHall();
  const site = buildSite();
  scene.add(H.root, site.root);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb9b5a6, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 300 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const inside = new THREE.PointLight(0xffb86b, 0, 60, 1.6);
  inside.position.set(0, 4.5, DIM.length / 2 - 5);
  const lampL = new THREE.PointLight(0xffd39a, 0, 14, 2);
  lampL.position.set(-4.2, 6.2, DIM.length / 2 + 1.2);
  const lampR = lampL.clone(); lampR.position.x = 4.2;
  scene.add(hemi, sun, sun.target, inside, lampL, lampR);

  const cam = new THREE.PerspectiveCamera(portrait ? 52 : 40, W / Hh, 0.5, 2000);
  if (portrait) { cam.position.set(44, 6.5, 96); cam.lookAt(-5, 9, 0); }
  else { cam.position.set(31, 5.6, 52); cam.lookAt(-3, 5.6, 0); }

  const all = (k) => H.parts[k];
  const show = (keys, on) => keys.forEach((k) => all(k).forEach((m) => (m.visible = on)));
  const urls = [];
  for (let s = 0; s < 5; s++) {
    show(Object.keys(H.parts), false);
    show(['foundations'], true);
    if (s >= 1) show(['slab', 'columns'], true);
    if (s >= 2) show(['rafters', 'purlins', 'bracing'], true);
    if (s >= 3) {
      show(['girts'], true);
      all('roofSheets').forEach((m) => (m.visible = m.userData.bay <= 5));
      all('wallSheets').forEach((m) => (m.visible = m.userData.side > 0 ? m.userData.bay >= 3 : true));
    }
    if (s >= 4) show(['roofSheets', 'wallSheets', 'gables', 'trims', 'door'], true);
    site.dirt.visible = s <= 2;
    site.apron.visible = s >= 3;
    site.pile.visible = s <= 1;
    site.pile.scale.y = s === 0 ? 1 : 0.55;
    site.fence.visible = s <= 3;
    if (s === 1) site.setCrane(true, 0.28, 1.0, 'column', 11.5);
    else if (s === 2) site.setCrane(true, -0.12, 0.95, 'rafter', 13.5);
    else if (s === 3) site.setCrane(true, 0.18, 1.06, 'sheets', 14);
    else site.setCrane(false);

    const k = SKIES[s];
    scene.background = skyTexture(k.top, k.bot);
    scene.fog = new THREE.Fog(new THREE.Color(k.bot), 180, 950);
    sun.position.set(...k.sun);
    sun.color.setHex(k.col);
    sun.intensity = k.I;
    hemi.intensity = k.hemi;
    r.toneMappingExposure = k.exp;
    site.winMat.emissiveIntensity = k.win;
    inside.intensity = s === 4 ? 520 : 0;
    lampL.intensity = lampR.intensity = s === 4 ? 160 : 0;

    r.render(scene, cam);
    urls.push(canvas.toDataURL('image/jpeg', 0.86));
    await frame();
  }
  r.dispose();
  r.forceContextLoss();
  return urls;
}

function createTimelapse() {
  const sec = document.querySelector('.tl');
  if (!sec) return null;
  const stack = sec.querySelector('.tl-stack');
  const num = sec.querySelector('.tl-num');
  const steps = [...sec.querySelectorAll('.tl-steps li')];
  const nowDay = sec.querySelector('.tl-now small');
  const nowName = sec.querySelector('.tl-now span');
  const days = Number(sec.dataset.days) || 90;
  sec.querySelector('.tl-day small').textContent = ' / ' + String(days).padStart(3, '0');
  let imgs = [];
  let started = false;

  async function prepare() {
    if (started) return;
    started = true;
    let urls;
    try {
      urls = await renderStages();
    } catch (e) {
      // No WebGL: fall back to finished-project photos
      urls = ['project3', 'project5', 'project6', 'project8', 'project9'].map((n) => `https://gjergji-konstruksion.github.io/Berdice-e-Siperme-Shkoder/${n}.jpg`);
    }
    stack.innerHTML = '';
    sec.classList.add('ready');
    imgs = urls.map((u, i) => {
      const im = new Image();
      im.src = u;
      im.alt = i === 0 ? 'Simulim 3D i montimit të një kapanoni hekuri, në pesë faza' : '';
      stack.appendChild(im);
      return im;
    });
    update(lastP, true);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) { io.disconnect(); prepare(); }
    }, { rootMargin: '120% 0px' });
    io.observe(sec);
  } else prepare();

  let lastP = 0;
  function update(p, force) {
    if (!force && Math.abs(p - lastP) < 1e-5 && imgs.length) return;
    lastP = p;
    const t = p * 4;
    imgs.forEach((im, k) => {
      if (k === 0) return;
      const o = t >= k ? 1 : t > k - 1 ? smooth(0.3, 0.75, t - (k - 1)) : 0;
      im.style.opacity = String(o);
    });
    const day = Math.round(1 + p * (days - 1));
    num.textContent = String(day).padStart(3, '0');
    const idx = Math.min(4, Math.floor(t + 0.5));
    steps.forEach((s, i) => { s.classList.toggle('active', i === idx); s.classList.toggle('done', i < idx); });
    if (nowName) { nowName.textContent = steps[idx].querySelector('b').textContent; nowDay.textContent = 'Dita ' + steps[idx].dataset.day; }
  }
  return { sec, layout() {}, update, prepare };
}

// =====================================================================
// Main loop — smoothed scroll progress drives every scene
// =====================================================================
const scenes = [createHall(), createTimelapse()].filter(Boolean);
const coarse = window.matchMedia('(pointer: coarse)').matches;
const state = scenes.map((s) => ({ s, cur: progressOf(s.sec) }));

function relayout() { scenes.forEach((s) => s.layout()); }
let rt;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
window.addEventListener('load', relayout);

function tick(time) {
  for (const st of state) {
    const target = progressOf(st.s.sec);
    st.cur = reduced ? target : lerp(st.cur, target, coarse ? 0.3 : 0.14);
    if (Math.abs(st.cur - target) < 0.0004) st.cur = target;
    if (inView(st.s.sec, 200)) st.s.update(st.cur, time);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
