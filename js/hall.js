// 3D model of a steel portal-frame hall (kapanon) + the job site around it.
// Used twice on the homepage: the scroll-assembled hall (section 02) and the time-lapse renders (section 04).
import * as THREE from 'three';

export const DIM = { span: 24, length: 45, frames: 9, eave: 7, ridge: 9.4 };
const ORANGE = 0xff5a1f;
const PI = Math.PI;

// I-profile cross-section. depthAlongY=true → the web is vertical in the shape's own XY plane.
function iShape(h, b, tw, tf, depthAlongY) {
  const p = [
    [-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, -h / 2 + tf], [tw / 2, -h / 2 + tf],
    [tw / 2, h / 2 - tf], [b / 2, h / 2 - tf], [b / 2, h / 2], [-b / 2, h / 2],
    [-b / 2, h / 2 - tf], [-tw / 2, h / 2 - tf], [-tw / 2, -h / 2 + tf], [-b / 2, -h / 2 + tf],
  ];
  const s = new THREE.Shape();
  p.forEach(([x, y], i) => {
    const px = depthAlongY ? x : y;
    const py = depthAlongY ? y : x;
    if (i === 0) s.moveTo(px, py); else s.lineTo(px, py);
  });
  s.closePath();
  return s;
}

// Profile extruded along +Y (for vertical members), starting at y=0.
function verticalI(h, b, tw, tf, length, depthAlongX = true) {
  const g = new THREE.ExtrudeGeometry(iShape(h, b, tw, tf, !depthAlongX), { depth: length, bevelEnabled: false });
  g.rotateX(-PI / 2);
  return g;
}

// Corrugated sheet texture — 1 tile = 1 metre, ribs every 25 cm.
function ribTexture(base = '#dfe2e4') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 8;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 128, 8);
  for (let i = 0; i < 4; i++) {
    const o = i * 32;
    x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(o + 2, 0, 3, 8);
    x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(o + 11, 0, 4, 8);
    x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(o + 15, 0, 6, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Quad from 4 corners (a,b,c,d in order) with UVs in metres (u = z, v = along second axis).
function quad(a, b, c, d, uvs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...uvs[0], ...uvs[1], ...uvs[2], ...uvs[0], ...uvs[2], ...uvs[3]], 2));
  g.computeVertexNormals();
  return g;
}

export function makeMaterials() {
  return {
    steel: new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.5, metalness: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.55, metalness: 0.45 }),
    rod: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.45, metalness: 0.6 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xbab6ae, roughness: 1 }),
    slab: new THREE.MeshStandardMaterial({ color: 0xc8c5be, roughness: 0.95 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.6, metalness: 0.5 }),
    sheet: new THREE.MeshStandardMaterial({ map: ribTexture(), roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide }),
    door: new THREE.MeshStandardMaterial({ map: ribTexture('#3a3e44'), roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }),
  };
}

export function buildHall() {
  const { span: S, length: L, frames: N, eave: E, ridge: R } = DIM;
  const M = makeMaterials();
  const root = new THREE.Group();
  const parts = { slab: [], foundations: [], columns: [], rafters: [], purlins: [], girts: [], bracing: [], roofSheets: [], wallSheets: [], gables: [], trims: [], door: [] };
  const bay = L / (N - 1);
  const zs = Array.from({ length: N }, (_, i) => -L / 2 + i * bay);
  const zn = (z) => (z + L / 2) / L; // 0 front-back order helper

  const add = (key, mesh, order = 0, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.updateMatrix();
    mesh.userData.base = mesh.position.clone();
    mesh.userData.order = order;
    parts[key].push(mesh);
    root.add(mesh);
    return mesh;
  };

  // --- Slab + foundations + base plates ---
  const slab = new THREE.Mesh(new THREE.BoxGeometry(S + 1.6, 0.14, L + 1.6), M.slab);
  slab.position.set(0, -0.06, 0);
  add('slab', slab, 0, false);

  const fGeo = new THREE.BoxGeometry(1.3, 0.8, 1.3);
  const pGeo = new THREE.BoxGeometry(0.62, 0.05, 0.62);
  const gableX = [-5.5, 5.5];
  const footPoints = [];
  zs.forEach((z) => [-S / 2, S / 2].forEach((x) => footPoints.push([x, z])));
  [-L / 2, L / 2].forEach((z) => gableX.forEach((x) => footPoints.push([x, z])));
  footPoints.forEach(([x, z]) => {
    const f = new THREE.Mesh(fGeo, M.concrete);
    f.position.set(x, -0.33, z);
    add('foundations', f, zn(z));
    const p = new THREE.Mesh(pGeo, M.plate);
    p.position.set(x, 0.085, z);
    add('foundations', p, zn(z) + 0.01);
  });

  // --- Columns (HEA, web in the frame plane) ---
  const colGeo = verticalI(0.42, 0.3, 0.03, 0.04, E + 0.3, true);
  zs.forEach((z) => [-S / 2, S / 2].forEach((x, k) => {
    const c = new THREE.Mesh(colGeo, M.steel);
    c.position.set(x, 0.1, z);
    add('columns', c, zn(z) + k * 0.02);
  }));
  // Gable wind posts
  [-L / 2, L / 2].forEach((z) => gableX.forEach((x) => {
    const h = E + (R - E) * (1 - Math.abs(x) / (S / 2)) - 0.1;
    const g = new THREE.Mesh(verticalI(0.3, 0.2, 0.025, 0.03, h, false), M.steel);
    g.position.set(x, 0.1, z);
    add('columns', g, zn(z) + 0.05);
  }));

  // --- Rafters (IPE, pitched) ---
  const run = S / 2 + 0.3;
  const rise = (R - E) * (run / (S / 2));
  const rLen = Math.hypot(run, rise);
  const rafGeo = new THREE.ExtrudeGeometry(iShape(0.48, 0.22, 0.03, 0.04, true), { depth: rLen, bevelEnabled: false });
  zs.forEach((z) => [-1, 1].forEach((sg) => {
    const m = new THREE.Mesh(rafGeo, M.steel);
    m.position.set(sg * run, R + 0.16 - rise, z);
    m.lookAt(0, R + 0.16, z);
    add('rafters', m, zn(z) + (sg > 0 ? 0.03 : 0));
  }));
  // Haunch / ridge plates
  const hp = new THREE.BoxGeometry(0.06, 0.8, 0.3);
  zs.forEach((z) => {
    const r = new THREE.Mesh(hp, M.plate);
    r.position.set(0, R + 0.1, z);
    add('rafters', r, zn(z) + 0.04);
  });

  // --- Purlins (roof) + girts (walls) ---
  const slope = Math.atan2(R - E, S / 2);
  const pGeoL = new THREE.BoxGeometry(0.1, 0.22, L + 0.9);
  const us = [0.02, 0.21, 0.4, 0.59, 0.78, 0.97];
  us.forEach((u) => [-1, 1].forEach((sg) => {
    const m = new THREE.Mesh(pGeoL, M.dark);
    m.position.set(sg * (S / 2) * (1 - u), E + (R - E) * u + 0.5, 0);
    m.rotation.z = -sg * slope;
    add('purlins', m, u + (sg > 0 ? 0.01 : 0));
  }));
  const gGeo = new THREE.BoxGeometry(0.14, 0.22, L + 0.5);
  [1.9, 3.9, 5.9].forEach((y, i) => [-1, 1].forEach((sg) => {
    const m = new THREE.Mesh(gGeo, M.dark);
    m.position.set(sg * (S / 2 + 0.28), y, 0);
    add('girts', m, i / 3 + (sg > 0 ? 0.01 : 0));
  }));

  // --- Cross bracing (rods) in end bays: roof + walls ---
  const rod = (a, b, order) => {
    const A = new THREE.Vector3(...a); const B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), M.rod);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    add('bracing', m, order);
  };
  [0, N - 2].forEach((bi) => {
    const za = zs[bi]; const zb = zs[bi + 1];
    [-1, 1].forEach((sg) => {
      const x1 = sg * (S / 2) * 0.97; const y1 = E + (R - E) * 0.03 + 0.62;
      const x2 = sg * 0.35; const y2 = R - (R - E) * 0.03 + 0.62;
      rod([x1, y1, za], [x2, y2, zb], zn(za));
      rod([x1, y1, zb], [x2, y2, za], zn(za) + 0.01);
      const xw = sg * (S / 2 + 0.05);
      rod([xw, 0.5, za], [xw, E - 0.2, zb], zn(za) + 0.02);
      rod([xw, 0.5, zb], [xw, E - 0.2, za], zn(za) + 0.03);
    });
  });

  // --- Cladding: roof + side walls per bay, gables, trims, door ---
  const over = 0.6;
  const eY = E + 0.62 - (R - E) / (S / 2) * over;
  const rY = R + 0.62;
  const slopeLen = Math.hypot(S / 2 + over, rY - eY);
  for (let i = 0; i < N - 1; i++) {
    const z0 = zs[i] - (i === 0 ? 0.45 : 0);
    const z1 = zs[i + 1] + (i === N - 2 ? 0.45 : 0);
    [-1, 1].forEach((sg) => {
      const xe = sg * (S / 2 + over);
      const g = quad([xe, eY, z0], [0, rY, z0], [0, rY, z1], [xe, eY, z1], [[z0, 0], [z0, slopeLen], [z1, slopeLen], [z1, 0]]);
      const m = new THREE.Mesh(g, M.sheet);
      m.userData.side = sg; m.userData.bay = i;
      add('roofSheets', m, i / (N - 1));
      const xw = sg * (S / 2 + 0.38);
      const wg = quad([xw, 0.12, z0], [xw, E + 0.55, z0], [xw, E + 0.55, z1], [xw, 0.12, z1], [[z0, 0], [z0, E], [z1, E], [z1, 0]]);
      const w = new THREE.Mesh(wg, M.sheet);
      w.userData.side = sg; w.userData.bay = i;
      add('wallSheets', w, i / (N - 1));
    });
  }
  [-1, 1].forEach((front) => {
    const s = new THREE.Shape();
    const x = S / 2 + 0.38;
    s.moveTo(-x, 0.12); s.lineTo(x, 0.12); s.lineTo(x, E + 0.55); s.lineTo(0, R + 0.62); s.lineTo(-x, E + 0.55); s.closePath();
    if (front > 0) {
      const h = new THREE.Path();
      h.moveTo(-3.2, 0.12); h.lineTo(-3.2, 5.4); h.lineTo(3.2, 5.4); h.lineTo(3.2, 0.12); h.closePath();
      s.holes.push(h);
    }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), M.sheet);
    m.position.z = front * (L / 2 + 0.4);
    m.userData.front = front;
    add('gables', m, front > 0 ? 1 : 0);
  });
  // Roller door, half open
  const dz = L / 2 + 0.36; // ribs run horizontally on a roller door → u follows height
  const door = new THREE.Mesh(quad([-3.2, 2.7, dz], [3.2, 2.7, dz], [3.2, 5.4, dz], [-3.2, 5.4, dz], [[4, 0], [4, 6.4], [8, 6.4], [8, 0]]), M.door);
  add('door', door, 0);
  // Orange trims: eave gutters, corners, door frame
  const tr = (w, h, d, x, y, z, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.steel);
    m.position.set(x, y, z); m.rotation.z = rz;
    add('trims', m, 0);
  };
  [-1, 1].forEach((sg) => {
    tr(0.28, 0.3, L + 1.2, sg * (S / 2 + over + 0.08), eY - 0.05, 0);
    [-1, 1].forEach((fz) => tr(0.3, E + 0.5, 0.3, sg * (S / 2 + 0.4), (E + 0.5) / 2 + 0.1, fz * (L / 2 + 0.42)));
    tr(Math.hypot(S / 2 + 0.4, R - E) + 0.2, 0.22, 0.24, sg * (S / 4 + 0.2), (E + R) / 2 + 0.62, L / 2 + 0.46, -sg * slope);
  });
  tr(0.8, 0.16, L + 1.2, 0, R + 0.7, 0);
  tr(0.25, 5.4, 0.25, -3.3, 2.8, L / 2 + 0.48);
  tr(0.25, 5.4, 0.25, 3.3, 2.8, L / 2 + 0.48);
  tr(6.85, 0.3, 0.25, 0, 5.5, L / 2 + 0.48);

  Object.values(parts).forEach((arr) => arr.sort((a, b) => a.userData.order - b.userData.order));
  return { root, parts, M, zs };
}

// ---------------------------------------------------------------------------
// Job site around the hall: ground, road, houses, trees, Shkodër-style mountains, mobile crane, steel pile, fence.
export function buildSite() {
  const { span: S, length: L } = DIM;
  const root = new THREE.Group();
  const mat = (c, r = 0.9, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
  const box = (w, h, d, material, x, y, z, parent = root, cast = true) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    b.position.set(x, y, z); b.castShadow = cast; b.receiveShadow = true;
    parent.add(b); return b;
  };
  const plane = (w, d, material, x, y, z) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    p.rotation.x = -PI / 2; p.position.set(x, y, z); p.receiveShadow = true;
    root.add(p); return p;
  };

  plane(1600, 1600, mat(0xb8b49f, 1), 0, -0.02, 0);
  const dirt = plane(S + 12, L + 14, mat(0x9c8a6d, 1), 0, 0.0, 0);
  const apron = plane(S + 10, L + 18, mat(0xc4c1ba, 0.95), 0, 0.01, 2);
  const roadZ = L / 2 + 24;
  plane(1600, 9, mat(0x46484b, 0.95), 0, 0.03, roadZ);
  box(1600, 0.16, 3.2, mat(0xd6d3cb, 1), 0, 0.08, roadZ - 6.2, root, false);
  const dashMat = mat(0xf2f2ee, 0.8);
  for (let x = -300; x < 300; x += 7) box(3.2, 0.02, 0.22, dashMat, x, 0.05, roadZ, root, false);

  // Houses (two-storey, terracotta roofs)
  const winMat = new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.3, metalness: 0.2, emissive: 0xffc27a, emissiveIntensity: 0 });
  const roofMat = mat(0xa9573c, 0.85);
  const wallCols = [0xeee8dd, 0xe2d8c6, 0xd8d5ce, 0xf2ede3, 0xe6dccb];
  const houses = [
    [-50, -32, 12, 10, 7], [-31, -62, 14, 10, 9], [40, -44, 11, 12, 6.5], [64, -14, 12, 10, 8],
    [-72, 4, 10, 10, 6.5], [18, -80, 18, 12, 12], [-62, -48, 9, 9, 6], [78, -52, 12, 12, 9],
  ];
  houses.forEach(([x, z, w, d, h], i) => {
    box(w, h, d, mat(wallCols[i % wallCols.length], 0.95), x, h / 2, z);
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2 - 0.5, 0); sh.lineTo(w / 2 + 0.5, 0); sh.lineTo(0, h * 0.32); sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: d + 0.8, bevelEnabled: false });
    const r = new THREE.Mesh(rg, roofMat);
    r.position.set(x, h, z - d / 2 - 0.4); r.castShadow = true;
    root.add(r);
    const floors = Math.max(1, Math.round(h / 3.2));
    for (let f = 0; f < floors; f++) {
      for (let k = 0; k < Math.floor(w / 3); k++) {
        box(1.2, 1.4, 0.1, winMat, x - w / 2 + 1.8 + k * 3, 1.6 + f * 3.1, z + d / 2 + 0.03, root, false);
      }
    }
  });

  // Cypress trees
  const leaf = mat(0x3d5a3b, 0.95); const trunk = mat(0x5a4636, 1);
  [[-42, roadZ - 10], [-30, roadZ - 10], [-18, roadZ - 10], [46, roadZ - 10], [58, -2], [-46, -12], [-22, -44], [32, -26], [52, -30], [-36, -20]].forEach(([x, z], i) => {
    const h = 6 + (i % 3) * 1.6;
    box(0.35, 1.2, 0.35, trunk, x, 0.6, z);
    const c = new THREE.Mesh(new THREE.ConeGeometry(1 + (i % 2) * 0.3, h, 8), leaf);
    c.position.set(x, 1 + h / 2, z); c.castShadow = true; root.add(c);
  });

  // Mountains on the horizon
  const mnt = new THREE.MeshStandardMaterial({ color: 0x8695a5, roughness: 1, flatShading: true });
  [[-380, -520, 190, 120], [-120, -600, 230, 150], [150, -560, 200, 130], [420, -520, 210, 110], [0, -720, 300, 190], [-600, -650, 260, 140], [640, -640, 260, 150]].forEach(([x, z, r, h]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mnt);
    m.position.set(x, h / 2 - 4, z); m.rotation.y = x * 0.01;
    root.add(m);
  });

  // Steel delivery pile
  const pile = new THREE.Group();
  const pm = mat(ORANGE, 0.55, 0.2);
  for (let i = 0; i < 9; i++) {
    const row = Math.floor(i / 3);
    box(10, 0.4, 0.32, pm, 0, 0.35 + row * 0.42, -0.8 + (i % 3) * 0.6 + (row % 2) * 0.2, pile);
  }
  box(0.3, 0.2, 2.4, mat(0x6b5a45), -3.5, 0.1, 0, pile); box(0.3, 0.2, 2.4, mat(0x6b5a45), 3.5, 0.1, 0, pile);
  pile.position.set(-S / 2 - 9, 0, 12); pile.rotation.y = 0.15;
  root.add(pile);

  // Construction fence
  const fence = new THREE.Group();
  const fm = mat(0xf4f4f0, 0.8); const fo = mat(ORANGE, 0.7);
  for (let x = -26; x <= 26; x += 3.5) {
    if (Math.abs(x) < 4) continue;
    box(3.3, 1.9, 0.06, fm, x, 1.05, 0, fence);
    box(3.3, 0.18, 0.07, fo, x, 1.5, 0, fence, false);
    box(0.5, 0.14, 0.5, mat(0x555555), x - 1.65, 0.07, 0, fence);
  }
  fence.position.z = L / 2 + 13;
  root.add(fence);

  // Mobile crane
  const crane = new THREE.Group();
  const white = mat(0xf0f0ec, 0.6, 0.1); const orng = mat(ORANGE, 0.5, 0.2); const dk = mat(0x222428, 0.6, 0.3);
  box(12, 1.5, 2.7, white, 0, 1.6, 0, crane);
  box(2.4, 2.3, 2.7, orng, 6.8, 2.0, 0, crane);
  box(0.1, 1, 2.3, mat(0x23313d, 0.2, 0.4), 8.02, 2.4, 0, crane, false);
  const wheelG = new THREE.CylinderGeometry(0.62, 0.62, 2.8, 14);
  [-4.4, -2.8, 2.8, 4.6].forEach((x) => { const w = new THREE.Mesh(wheelG, dk); w.rotation.x = PI / 2; w.position.set(x, 0.62, 0); w.castShadow = true; crane.add(w); });
  [-5, 5].forEach((x) => [-1, 1].forEach((s) => { box(0.35, 0.3, 2.8, orng, x, 0.95, s * 2.4, crane); box(0.9, 0.16, 0.9, dk, x, 0.08, s * 3.8, crane); }));
  const upper = new THREE.Group(); upper.position.set(-1.6, 2.35, 0); crane.add(upper);
  box(4.2, 1.6, 2.6, orng, -0.4, 0.8, 0, upper);
  box(1.3, 1.5, 2.6, dk, -2.9, 0.85, 0, upper);
  box(1.4, 1.6, 1, white, 0.8, 1.9, 1.0, upper);
  const pivot = new THREE.Group(); pivot.position.set(1.4, 1.5, 0); upper.add(pivot);
  const boomLen = 27;
  const boom = box(boomLen, 0.8, 0.8, orng, boomLen / 2, 0, 0, pivot);
  box(boomLen * 0.55, 0.5, 0.5, white, boomLen * 0.2, 0.45, 0, pivot);
  const tip = new THREE.Object3D(); tip.position.set(boomLen, 0, 0); pivot.add(tip);
  crane.position.set(S / 2 + 9, 0, 4); crane.rotation.y = PI * 0.92;
  root.add(crane);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), dk); cable.castShadow = true; root.add(cable);
  const hookBlock = box(0.7, 0.9, 0.5, mat(0xffc400, 0.5), 0, 0, 0);
  const loads = {
    column: box(0.42, 7.2, 0.3, pm, 0, 0, 0),
    rafter: box(12.4, 0.48, 0.24, pm, 0, 0, 0),
    sheets: box(7, 0.7, 1.2, mat(0xdfe2e4, 0.4, 0.35), 0, 0, 0),
  };
  boom.castShadow = true;

  const v = new THREE.Vector3();
  function setCrane(on, slew = 0, luff = 1, load = null, hookY = 12) {
    [crane, cable, hookBlock].forEach((o) => (o.visible = on));
    Object.values(loads).forEach((o) => (o.visible = false));
    if (!on) return;
    upper.rotation.y = slew;
    pivot.rotation.z = luff;
    crane.updateMatrixWorld(true);
    tip.getWorldPosition(v);
    const len = Math.max(0.5, v.y - hookY);
    cable.scale.set(1, len, 1);
    cable.position.set(v.x, hookY + len / 2, v.z);
    hookBlock.position.set(v.x, hookY - 0.45, v.z);
    if (load && loads[load]) {
      const l = loads[load];
      l.visible = true;
      const h = l.geometry.parameters.height;
      l.position.set(v.x, hookY - 1.1 - h / 2, v.z);
      l.rotation.y = load === 'rafter' ? 0.35 : 0;
    }
  }

  return { root, dirt, apron, pile, fence, winMat, setCrane };
}
