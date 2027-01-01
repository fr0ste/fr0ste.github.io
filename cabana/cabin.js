import * as THREE from 'three';
import { buildWizard } from '../mago/wizard.js';
import { buildLantern, hangUpright } from '../mago/lantern.js';
import { buildRaven } from '../cuervo/raven.js';

// The wizard's cabin as an isometric cutaway diorama. Floor 4x4 m centred on the origin.
// Visible walls: x = -2 (fireplace, window) and z = -2 (door, bookshelf). The camera looks from +x +y +z.
// Amber is reserved for the four interactive hotspots: mago, mesa, grimorio, ventana.

export const AMBER = new THREE.Color('#f2a541');
const WOOD = ['#3a4152', '#343b4b', '#2f3644', '#3d4557', '#363e4f'];
const STONE = ['#5d6b80', '#566377', '#647389', '#4f5b6e', '#5a6679'];
const BOOKS = ['#36415a', '#4a3c4a', '#3b4a46', '#4a4f5c', '#313a4e', '#423d50'];

// ---------- helpers ----------

let seed = 7;
const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967295;
const pick = arr => arr[Math.floor(rand() * arr.length)];
const range = (a, b) => a + rand() * (b - a);

function jitter(geometry, amount) {
  const p = geometry.attributes.position;
  const offsets = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1000)},${Math.round(p.getY(i) * 1000)},${Math.round(p.getZ(i) * 1000)}`;
    if (!offsets.has(k)) offsets.set(k, [range(-1, 1) * amount, range(-1, 1) * amount, range(-1, 1) * amount]);
    const [dx, dy, dz] = offsets.get(k);
    p.setXYZ(i, p.getX(i) + dx, p.getY(i) + dy, p.getZ(i) + dz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const matCache = new Map();
function mat(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0 }));
  }
  return matCache.get(color);
}
// Unique material that can glow amber; its emissiveIntensity is driven by the hotspot system.
function glowMat(color) {
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, emissive: AMBER, emissiveIntensity: 0.15 });
  m.userData.base = 0.15;
  m.userData.gain = 1;
  return m;
}

function mesh(geometry, material, [x, y, z] = [0, 0, 0], parent) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent?.add(m);
  return m;
}
const box = (w, h, d, j = 0) => (j ? jitter(new THREE.BoxGeometry(w, h, d), j) : new THREE.BoxGeometry(w, h, d));

// ---------- room shell ----------

// Horizontal log wall along an axis, with rectangular openings (window, door).
function logWall(parent, { axis, at, from, to, rows = 10, r = 0.13, openings = [] }) {
  for (let i = 0; i < rows; i++) {
    const y = r + i * r * 2;
    let segments = [[from, to]];
    for (const o of openings) {
      if (y + r <= o.bottom || y - r >= o.top) continue;
      segments = segments.flatMap(([a, b]) => {
        const out = [];
        if (o.start > a) out.push([a, Math.min(b, o.start)]);
        if (o.end < b) out.push([Math.max(a, o.end), b]);
        return out;
      });
    }
    for (const [a, b] of segments) {
      const len = b - a;
      if (len < 0.05) continue;
      const g = jitter(new THREE.CylinderGeometry(r, r, len, 6), 0.015);
      const log = mesh(g, mat(pick(WOOD)), [0, y, 0], parent);
      if (axis === 'z') {
        log.rotation.x = Math.PI / 2;
        log.position.set(at, y, (a + b) / 2);
      } else {
        log.rotation.z = Math.PI / 2;
        log.position.set((a + b) / 2, y, at);
      }
    }
  }
}

function buildShell(root) {
  // Floating base slab, icy blue like the reference diorama.
  mesh(box(4.6, 0.4, 4.6, 0.05), mat('#33425a'), [0, -0.22, 0], root);

  // Floor planks running along x.
  const n = 13, w = 4 / n;
  for (let i = 0; i < n; i++) {
    mesh(box(4, 0.06, w - 0.012, 0.008), mat(pick(WOOD)), [0, 0.0 + range(-0.006, 0.006), -2 + w / 2 + i * w], root);
  }

  logWall(root, { axis: 'z', at: -2, from: -2, to: 2, openings: [{ start: -1.5, end: -0.5, bottom: 1.0, top: 2.05 }] });
  logWall(root, { axis: 'x', at: -2, from: -2, to: 2, openings: [{ start: -0.75, end: 0.35, bottom: 0, top: 2.15 }] });

  // Corner posts.
  for (const [x, z] of [[-2.02, -2.02], [-2.02, 2.02], [2.02, -2.02]]) {
    mesh(box(0.3, 2.85, 0.3, 0.02), mat('#2c3240'), [x, 1.42, z], root);
  }
}

// ---------- fireplace ----------

function stoneFill(parent, [x0, x1], [y0, y1], [z0, z1]) {
  const rowH = 0.22;
  for (let y = y0, row = 0; y < y1 - 0.01; y += rowH, row++) {
    const h = Math.min(rowH, y1 - y);
    let z = z0 - (row % 2 ? 0.1 : 0);
    while (z < z1 - 0.01) {
      const len = range(0.22, 0.38);
      const a = Math.max(z, z0), b = Math.min(z + len, z1);
      if (b - a > 0.06) {
        mesh(box(x1 - x0 + range(-0.02, 0.03), h - 0.025, b - a - 0.025, 0.012), mat(pick(STONE)),
          [(x0 + x1) / 2 + range(-0.01, 0.015), y + h / 2, (a + b) / 2], parent);
      }
      z += len;
    }
  }
}

function buildFireplace(root) {
  const g = new THREE.Group();
  g.name = 'chimenea';
  root.add(g);
  const xb = -1.87, xf = -1.15;
  stoneFill(g, [xb, xf], [0, 1.25], [-0.15, 0.15]);
  stoneFill(g, [xb, xf], [0, 1.25], [0.97, 1.15]);
  stoneFill(g, [xb, xf], [0.88, 1.25], [0.15, 0.97]);
  mesh(box(0.82, 0.1, 1.42, 0.015), mat('#4f5b6e'), [(xb + xf) / 2 + 0.05, 1.3, 0.5], g); // mantel
  stoneFill(g, [xb, -1.42], [1.35, 3.3], [0.12, 0.88]); // chimney stack
  mesh(box(0.05, 0.88, 0.84), mat('#0b0e14'), [xb + 0.03, 0.44, 0.56], g); // soot back
  mesh(box(0.35, 0.06, 1.3, 0.01), mat('#4a5568'), [xf + 0.17, 0.03, 0.5], g); // hearth stones

  // Logs and cold spectral flames.
  for (const [rot, dz] of [[0.5, -0.05], [-0.5, 0.05]]) {
    const log = mesh(jitter(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), 0.01), mat('#2b2f37'), [-1.42, 0.08, 0.6 + dz], g);
    log.rotation.set(Math.PI / 2, 0, 0);
    log.rotation.y = rot;
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: '#2a9cc4', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: '#6fd2ec', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [];
  for (const [dx, dz, s, m] of [[0, 0, 1, flameMat], [0.02, -0.12, 0.7, flameMat], [-0.02, 0.13, 0.75, flameMat], [0.03, 0, 0.45, coreMat]]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.15 * s, 0.6 * s, 5), m);
    f.position.set(-1.42 + dx, 0.1 + 0.3 * s, 0.6 + dz);
    f.userData.base = { y: f.position.y, s };
    g.add(f);
    flames.push(f);
  }
  const light = new THREE.PointLight('#7fd8ee', 5, 5.5, 1.4);
  light.position.set(-1.2, 0.45, 0.65);
  g.add(light);
  // Soft cyan pool of light on the hearth so the fire reads even when the pillar hides the flames.
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 10),
    new THREE.MeshBasicMaterial({ color: '#3fb6d8', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-1.0, 0.07, 0.6);
  g.add(pool);

  return t => {
    flames.forEach((f, i) => {
      const k = 1 + 0.18 * Math.sin(t * 9 + i * 1.7) + 0.08 * Math.sin(t * 23 + i);
      f.scale.set(1, k, 1);
      f.rotation.y = t * 0.6 + i;
    });
    light.intensity = 5 + 0.8 * Math.sin(t * 11) + 0.4 * Math.sin(t * 27);
    pool.material.opacity = 0.2 + 0.04 * Math.sin(t * 11);
  };
}

// ---------- window, raven and sealed letter (hotspot "ventana") ----------

function buildWindow(root) {
  const g = new THREE.Group();
  g.name = 'ventana';
  root.add(g);
  const frame = glowMat('#3d4557');
  frame.emissiveIntensity = frame.userData.base = 0.03;
  frame.userData.gain = 0.35;
  const zc = -1.0, yc = 1.52, W = 1.0, H = 1.04, x = -1.95;
  mesh(box(0.14, 0.08, W + 0.08), frame, [x, yc + H / 2, zc], g);
  mesh(box(0.14, 0.08, W + 0.08), frame, [x, yc - H / 2, zc], g);
  mesh(box(0.14, H, 0.08), frame, [x, yc, zc - W / 2], g);
  mesh(box(0.14, H, 0.08), frame, [x, yc, zc + W / 2], g);
  mesh(box(0.06, H, 0.04), frame, [x, yc, zc], g);
  mesh(box(0.06, 0.04, W), frame, [x, yc, zc], g);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ color: '#1a2a44', transparent: true, opacity: 0.35 }),
  );
  glass.rotation.y = Math.PI / 2;
  glass.position.set(x - 0.02, yc, zc);
  g.add(glass);
  // Sill inside the room.
  mesh(box(0.3, 0.06, W + 0.25, 0.01), frame, [-1.78, yc - H / 2 - 0.02, zc], g);

  // Night sky and falling snow just outside, kept shallow so it never peeks over the wall.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ color: '#0d1830' }));
  sky.rotation.y = Math.PI / 2;
  sky.position.set(-2.45, yc, zc);
  root.add(sky);
  const count = 120;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) pos.set([range(-2.42, -2.16), range(0.95, 2.1), range(zc - 0.6, zc + 0.6)], i * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#dfe9f5', size: 3, sizeAttenuation: false }));
  root.add(snow);

  // Raven on the sill, turned toward the room.
  const raven = buildRaven();
  raven.position.set(-1.72, yc - H / 2 + 0.01, zc + 0.12);
  raven.rotation.y = -0.5; // in profile to the camera, gazing out of the window; the tail shows along the sill
  raven.scale.setScalar(1.45);
  raven.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.add(raven);

  // Sealed letter with a red wax seal.
  const letter = mesh(box(0.2, 0.012, 0.14), glowMat('#9a978c'), [-1.74, yc - H / 2 + 0.017, zc - 0.22], g);
  letter.rotation.y = 0.3;
  mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 7), glowMat('#8a2a24'), [-1.74, yc - H / 2 + 0.028, zc - 0.22], g);

  const head = raven.getObjectByName('cuervo_cabeza');
  return t => {
    const p = snowGeo.attributes.position;
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) - 0.012;
      let z = p.getZ(i) + 0.006;
      if (y < 0.95) { y = 2.1; z = range(zc - 0.6, zc + 0.6); }
      if (z > zc + 0.6) z = zc - 0.6;
      p.setY(i, y); p.setZ(i, z);
    }
    p.needsUpdate = true;
    // Occasional head turn.
    head.rotation.y = Math.sin(t * 0.7) > 0.6 ? 0.5 : Math.sin(t * 0.7) < -0.7 ? -0.4 : 0;
  };
}

// ---------- door ----------

function buildDoor(root) {
  const g = new THREE.Group();
  g.name = 'puerta';
  root.add(g);
  const z = -1.94, xc = -0.2, W = 1.0, H = 2.05;
  const planks = 5;
  for (let i = 0; i < planks; i++) {
    mesh(box(W / planks - 0.015, H, 0.07, 0.01), mat(pick(['#454e63', '#4b5469', '#404a5e'])), [xc - W / 2 + W / planks * (i + 0.5), H / 2, z], g);
  }
  for (const y of [0.4, 1.65]) {
    mesh(box(W * 0.92, 0.05, 0.02), mat('#1d2129'), [xc, y, z + 0.045], g);
  }
  mesh(new THREE.TorusGeometry(0.04, 0.008, 4, 8), mat('#1d2129'), [xc + 0.35, 1.0, z + 0.06], g);
  // Snow blown in under the door.
  for (let i = 0; i < 9; i++) {
    mesh(box(range(0.08, 0.2), range(0.015, 0.03), range(0.05, 0.14), 0.01), mat('#c7d3e0'),
      [xc + range(-0.45, 0.45), 0.04, z + range(0.08, 0.35)], g);
  }
}

// ---------- bookshelf, lectern and grimoire (hotspot "grimorio") ----------

function buildShelf(root) {
  const g = new THREE.Group();
  g.name = 'estante';
  root.add(g);
  const xc = 1.05, zc = -1.66, W = 1.1, H = 1.95, D = 0.38;
  const wood = mat('#414a5f');
  mesh(box(0.06, H, D), wood, [xc - W / 2, H / 2, zc], g);
  mesh(box(0.06, H, D), wood, [xc + W / 2, H / 2, zc], g);
  mesh(box(W + 0.06, 0.06, D), wood, [xc, H, zc], g);
  mesh(box(W, H, 0.03), mat('#2e3546'), [xc, H / 2, zc - D / 2 + 0.015], g);
  for (const y of [0.08, 0.55, 1.02, 1.49]) {
    mesh(box(W, 0.04, D), wood, [xc, y, zc], g);
    let x = xc - W / 2 + 0.05;
    while (x < xc + W / 2 - 0.12) {
      const bw = range(0.04, 0.075), bh = range(0.24, 0.36);
      if (rand() < 0.12) { x += 0.08; continue; }
      const b = mesh(box(bw, bh, range(0.2, 0.27)), mat(pick(BOOKS)), [x + bw / 2, y + 0.02 + bh / 2, zc + 0.02], g);
      if (rand() < 0.1) b.rotation.z = 0.25;
      x += bw + 0.005;
    }
  }
}

function buildLectern(root) {
  const g = new THREE.Group();
  g.name = 'atril';
  g.position.set(1.65, 0, -0.8);
  g.rotation.y = -0.35;
  root.add(g);
  const wood = mat('#3a4255');
  mesh(box(0.55, 0.06, 0.09, 0.008), wood, [0, 0.03, 0], g);
  mesh(box(0.09, 0.06, 0.55, 0.008), wood, [0, 0.03, 0], g);
  mesh(box(0.08, 1.0, 0.08, 0.006), wood, [0, 0.53, 0], g);
  const top = new THREE.Group();
  top.position.set(0, 1.05, 0);
  top.rotation.x = 0.42;
  g.add(top);
  mesh(box(0.56, 0.04, 0.44, 0.006), wood, [0, 0, 0], top);
  mesh(box(0.56, 0.05, 0.03), wood, [0, 0.03, 0.22], top); // ledge

  // Grimoire: navy cover, metal corners, an Othala rune in amber. It opens when read:
  // the front cover (with the upper half of the pages) swings over the spine at its left edge,
  // a few loose leaves flip after it, the pages light up and amber motes rise.
  const book = new THREE.Group();
  book.name = 'grimorio';
  book.position.set(0, 0.06, -0.01);
  top.add(book);
  const cover = glowMat('#26324a');
  cover.userData.gain = 0.08;
  const metal = mat('#7d8696');
  const paper = new THREE.MeshStandardMaterial({ color: '#8a8475', flatShading: true, roughness: 0.9, emissive: '#f6c77a', emissiveIntensity: 0 });
  const corners = (parent, y) => { for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mesh(box(0.05, 0.026, 0.05), metal, [x * 0.18 + 0.2, y, z * 0.14], parent); };

  const SPINE = -0.2; // book-local x of the spine
  const base = new THREE.Group(); base.position.x = SPINE; book.add(base);
  mesh(box(0.4, 0.018, 0.32), cover, [0.2, -0.0285, 0], base);          // back cover
  mesh(box(0.38, 0.025, 0.3), paper, [0.21, -0.007, 0], base);          // lower half of the pages
  corners(base, -0.0285);
  mesh(box(0.03, 0.075, 0.32), cover, [0, 0, 0], base);                  // spine

  const lid = new THREE.Group(); lid.position.x = SPINE; book.add(lid);
  mesh(box(0.38, 0.025, 0.3), paper, [0.21, 0.016, 0], lid);            // upper half of the pages
  mesh(box(0.4, 0.018, 0.32), cover, [0.2, 0.0375, 0], lid);            // front cover
  corners(lid, 0.0375);

  const rune = new THREE.MeshStandardMaterial({ color: '#f2a541', emissive: AMBER, emissiveIntensity: 0.6, flatShading: true });
  rune.userData.base = 0.6;
  rune.userData.gain = 1;
  const runeG = new THREE.Group();
  runeG.position.set(0.2, 0.048, 0);
  lid.add(runeG);
  // ᛟ (Othala): a diamond whose two lower edges run past the bottom point and cross into legs.
  const s = 0.05, c = -0.03, d = Math.PI / 4;
  for (const [x, z, a] of [[s / 2, -s / 2, d], [s / 2, s / 2, -d], [-s / 2, s / 2, d], [-s / 2, -s / 2, -d]]) {
    const seg = mesh(box(0.011, 0.006, s * Math.SQRT2 + 0.01), rune, [x, 0, z + c], runeG);
    seg.rotation.y = a;
  }
  for (const side of [-1, 1]) {
    const leg = mesh(box(0.011, 0.006, s * 0.8 * Math.SQRT2), rune, [side * 0.4 * s, 0, 1.4 * s + c], runeG);
    leg.rotation.y = side * d;
  }

  // Loose leaves that flip over after the cover.
  const leafMat = new THREE.MeshStandardMaterial({ color: '#b3ab98', flatShading: true, side: THREE.DoubleSide, emissive: '#f6c77a', emissiveIntensity: 0 });
  const leaves = [0, 1, 2].map(i => {
    const pv = new THREE.Group(); pv.position.set(SPINE, 0.006 + i * 0.002, 0); book.add(pv);
    const leaf = mesh(new THREE.PlaneGeometry(0.37, 0.29).rotateX(-Math.PI / 2), leafMat, [0.195, 0, 0], pv);
    leaf.castShadow = false;
    pv.visible = false;
    return pv;
  });

  // Warm light off the open pages, and motes drifting up from them.
  const pageLight = new THREE.PointLight('#f6b960', 0, 1.6, 1.5);
  pageLight.position.set(0, 0.25, 0);
  book.add(pageLight);
  const moteMat = new THREE.MeshBasicMaterial({ color: '#f7b955', transparent: true, opacity: 0, depthWrite: false });
  const motes = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.008), moteMat.clone());
    m.userData = { seed: i * 1.7, x: (Math.random() - 0.5) * 0.6, z: (Math.random() - 0.5) * 0.26, t: Math.random() };
    book.add(m);
    return m;
  });

  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  book.userData.anim = {
    open: 0, goal: 0,
    update(dt, t) {
      this.open += Math.sign(this.goal - this.open) * Math.min(Math.abs(this.goal - this.open), dt / (this.goal ? 1.1 : 0.7));
      const o = this.open;
      lid.rotation.z = Math.PI * ease(Math.min(1, o / 0.8));          // cover swings over the spine
      book.position.x = 0.2 * ease(Math.min(1, o / 0.8));             // keep the open spread centred
      leaves.forEach((pv, i) => {                                       // leaves follow, one after another
        const k = THREE.MathUtils.clamp((o - 0.25 - i * 0.12) / 0.5, 0, 1);
        pv.visible = k > 0 && k < 1;
        pv.rotation.z = Math.PI * ease(k);
        pv.children[0].rotation.z = Math.sin(k * Math.PI) * 0.25;     // a little curl mid-flip
      });
      const lit = THREE.MathUtils.clamp((o - 0.6) / 0.4, 0, 1);
      paper.emissiveIntensity = leafMat.emissiveIntensity = lit * (0.55 + 0.08 * Math.sin(t * 2.3));
      pageLight.intensity = lit * (1.3 + 0.15 * Math.sin(t * 3.1));
      for (const m of motes) {
        const u = m.userData;
        u.t = (u.t + dt * 0.35) % 1;
        m.position.set(u.x + Math.sin(t * 1.3 + u.seed) * 0.03, 0.04 + u.t * 0.45, u.z);
        m.rotation.y = t * 2 + u.seed;
        m.material.opacity = lit * Math.sin(u.t * Math.PI) * 0.9;
      }
    },
  };
  return book;
}

// ---------- table, map and mission scrolls (hotspot "mesa") ----------

export const MISSIONS = [
  { id: 'epsilon_bi', glyph: 'rombo', u: 0.172, v: 0.233 },
  { id: 'epsilon_ia', glyph: 'rombo', u: 0.791, v: 0.793 },
  { id: 'meltsan', glyph: 'triangulo', u: 0.812, v: 0.261 },
  { id: 'systech', glyph: 'x', u: 0.242, v: 0.758 },
];

function buildTable(root, mapTexture) {
  const g = new THREE.Group();
  g.name = 'mesa';
  g.position.set(0.45, 0, 0.4);
  root.add(g);
  const wood = WOOD;
  for (let i = 0; i < 4; i++) mesh(box(1.7, 0.07, 0.235, 0.008), mat(wood[i % wood.length]), [0, 0.8, -0.36 + i * 0.24], g);
  for (const [x, z] of [[0.72, 0.36], [0.72, -0.36], [-0.72, 0.36], [-0.72, -0.36]]) {
    mesh(box(0.09, 0.77, 0.09, 0.008), mat('#2c3240'), [x, 0.385, z], g);
  }
  mesh(box(1.4, 0.06, 0.05), mat('#2c3240'), [0, 0.2, 0.36], g);
  mesh(box(1.4, 0.06, 0.05), mat('#2c3240'), [0, 0.2, -0.36], g);

  // Map: the generated parchment, darkened so it never competes with amber.
  const W = 1.05, H = 0.7;
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshStandardMaterial({ map: mapTexture, color: '#c3c7ce', roughness: 1 }),
  );
  map.rotation.x = -Math.PI / 2;
  map.rotation.z = 0.06;
  map.position.set(-0.05, 0.852, 0);
  map.receiveShadow = true;
  g.add(map);

  // Glyph markers on the map, one per mission.
  const markers = new THREE.Group();
  markers.position.copy(map.position);
  markers.rotation.y = 0.06;
  g.add(markers);
  const markerMeshes = {};
  for (const m of MISSIONS) {
    const mm = glowMat('#f2a541');
    mm.emissiveIntensity = mm.userData.base = 0.35;
    mm.userData.gain = 1;
    let geo;
    mm.userData.mission = m.id;
    if (m.glyph === 'rombo') geo = new THREE.OctahedronGeometry(0.035, 0);
    else if (m.glyph === 'triangulo') geo = new THREE.ConeGeometry(0.035, 0.05, 3);
    else geo = new THREE.BoxGeometry(0.075, 0.01, 0.014);
    const marker = mesh(geo, mm, [(m.u - 0.5) * W, 0.012, (m.v - 0.5) * H], markers);
    if (m.glyph === 'rombo') marker.scale.set(1, 0.3, 1);
    if (m.glyph === 'x') {
      marker.rotation.y = Math.PI / 4;
      const bar = mesh(geo, mm, [0, 0, 0], marker);
      bar.rotation.y = Math.PI / 2;
    }
    markerMeshes[m.id] = marker;
    marker.userData.mission = m.id;
  }

  // Four rolled scrolls, one per mission.
  const spots = [[-0.5, 0.88, 0.25, 0.5], [-0.45, 0.88, -0.25, -0.4], [0.62, 0.88, -0.18, 1.3], [0.58, 0.88, 0.24, 0.2]];
  const scrolls = MISSIONS.map((m, i) => {
    const s = new THREE.Group();
    s.name = `scroll_${m.id}`;
    s.userData.mission = m.id;
    const [x, y, z, rot] = spots[i];
    s.position.set(x, y, z);
    s.rotation.y = rot;
    const paper = glowMat('#8d8a80');
    paper.userData.mission = m.id;
    const roll = mesh(jitter(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 7), 0.003), paper, [0, 0, 0], s);
    roll.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      const knob = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 6), mat('#2a2f3a'), [side * 0.19, 0, 0], s);
      knob.rotation.z = Math.PI / 2;
    }
    g.add(s);
    return s;
  });

  return { scrolls, markerMeshes };
}

// ---------- small props ----------

function buildProps(root) {
  // Barrel under the window.
  const barrel = mesh(jitter(new THREE.LatheGeometry(
    [[0, 0], [0.24, 0], [0.28, 0.2], [0.29, 0.35], [0.28, 0.5], [0.24, 0.7], [0, 0.7]].map(([r, y]) => new THREE.Vector2(r, y)), 9), 0.01),
    mat('#363d4d'), [-1.45, 0, -1.55], root);
  for (const y of [0.15, 0.55]) mesh(new THREE.TorusGeometry(0.28, 0.012, 3, 9), mat('#1d2129'), [-1.45, y, -1.55], root).rotation.x = Math.PI / 2;
  barrel.name = 'barril';

  // Firewood stack by the hearth.
  for (let i = 0; i < 7; i++) {
    const row = i < 4 ? 0 : 1;
    const col = row ? i - 4 : i;
    const log = mesh(jitter(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), 0.008), mat(pick(['#4a4f5a', '#555a64', '#3f444e'])),
      [-1.85 + col * 0.13 + row * 0.065, 0.065 + row * 0.11, 1.72], root);
    log.rotation.x = Math.PI / 2;
  }

  // Stool.
  mesh(jitter(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8), 0.006), mat('#3a4152'), [1.35, 0.5, 1.45], root);
  for (const [dx, dz] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]]) {
    const leg = mesh(box(0.045, 0.5, 0.045), mat('#2c3240'), [1.35 + dx, 0.25, 1.45 + dz], root);
    leg.rotation.set(dz * 0.6, 0, -dx * 0.6);
  }
}

// ---------- assembly ----------

export function buildCabin(scene, { mapTexture }) {
  const root = new THREE.Group();
  root.name = 'cabana';
  scene.add(root);

  buildShell(root);
  const updFire = buildFireplace(root);
  const updWindow = buildWindow(root);
  buildDoor(root);
  buildShelf(root);
  const grimoire = buildLectern(root);
  const { scrolls, markerMeshes } = buildTable(root, mapTexture);
  buildProps(root);

  // Wizard by the fire, facing the viewer, lantern in hand.
  const wizard = buildWizard({ pose: 'escena' });
  wizard.position.set(-0.75, 0.03, 1.3);
  wizard.rotation.y = Math.PI / 4;
  wizard.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.add(wizard);
  const lantern = buildLantern();
  wizard.getObjectByName('mago_mano_der').add(lantern);
  hangUpright(lantern);

  const hotspots = [
    { id: 'mago', label: 'El Mago', objects: [wizard, lantern] },
    { id: 'mesa', label: 'Mesa de mapas', objects: [root.getObjectByName('mesa')] },
    { id: 'grimorio', label: 'Grimorio', objects: [grimoire, root.getObjectByName('atril')] }, // whole lectern answers the cursor
    { id: 'ventana', label: 'Ventana del cuervo', objects: [root.getObjectByName('ventana')] },
  ];
  root.updateMatrixWorld(true);
  for (const h of hotspots) {
    h.materials = new Set();
    h.center = new THREE.Vector3();
    const bbox = new THREE.Box3();
    bbox.expandByObject(h.objects[0]); // camera frames the main object
    for (const o of h.objects) {
      o.traverse(c => {
        c.userData.hotspot = h;
        if (c.isMesh && c.material.emissive && c.material.emissive.equals(AMBER)) h.materials.add(c.material);
      });
    }
    bbox.getCenter(h.center);
  }
  const glass = lantern.getObjectByName('linterna_vidrio').material;
  hotspots[0].materials.delete(glass); // the lantern glass is driven below, not by the glow system
  const lanternLight = lantern.getObjectByName('linterna_luz');
  const hood = wizard.getObjectByName('mago_capucha');

  return {
    root,
    hotspots,
    setBook(open) { grimoire.userData.anim.goal = open ? 1 : 0; },
    update(t) {
      const dt = Math.min(0.1, t - (this._t ?? t)); this._t = t;
      grimoire.userData.anim.update(dt, t);
      updFire(t);
      updWindow(t);
      // Wizard breathes; the lantern flickers.
      wizard.scale.y = 1 + 0.008 * Math.sin(t * 1.6);
      hood.rotation.x = 0.03 * Math.sin(t * 0.8);
      const boost = 1 + (hotspots[0].glow ?? 0) * 0.8;
      lanternLight.intensity = (0.8 + 0.12 * Math.sin(t * 13) + 0.06 * Math.sin(t * 31)) * boost;
      glass.emissiveIntensity = (1.4 + 0.2 * Math.sin(t * 13)) * boost;
    },
  };
}
