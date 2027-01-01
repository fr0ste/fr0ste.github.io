import * as THREE from 'three';
import { buildLantern } from '../mago/lantern.js';

// The storm outside: a snowy clearing, a trodden path and the closed log cabin.
// Everything the traveler can bump into is returned as circles / wall segments.

const AMBER = '#f2a541';
let seed = 11;
const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967295;
const range = (a, b) => a + rand() * (b - a);
const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95, ...extra });

function jitter(geo, amount) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let h = Math.imul(Math.round(v.x * 1000) ^ 0x9e37, 2654435761) ^ Math.imul(Math.round(v.y * 1000), 40503) ^ Math.imul(Math.round(v.z * 1000), 2246822507);
    const r = () => (((h = Math.imul(h ^ (h >>> 13), 1274126177)) >>> 0) / 4294967295 - 0.5) * 2 * amount;
    p.setXYZ(i, v.x + r(), v.y + r() * 0.6, v.z + r());
  }
  geo.computeVertexNormals();
  return geo;
}

function add(parent, geo, material, [x, y, z] = [0, 0, 0], { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// ---------- layout ----------
export const CABIN = { x: 0, z: -4, hx: 2.4, hz: 2.0, wall: 2.2, ridge: 3.6 };
const DOOR = { x0: -1.3, x1: -0.3 };            // on the front face (z = CABIN.z + hz)
const FRONT_Z = CABIN.z + CABIN.hz;
export const START = new THREE.Vector3(4.4, 0, 10.5);
export const GUIDE_START = new THREE.Vector3(3.5, 0, 8.9);
// Where the guide walks, ending inside the doorway.
export const GUIDE_PATH = [
  new THREE.Vector3(2.9, 0, 6.4), new THREE.Vector3(1.6, 0, 3.6),
  new THREE.Vector3(-0.2, 0, 1.2), new THREE.Vector3(-0.8, 0, -1.2), new THREE.Vector3(-0.8, 0, -2.6),
];
const PATH = new THREE.CatmullRomCurve3([
  START.clone().add(new THREE.Vector3(0.6, 0, 1.6)), START, GUIDE_START, ...GUIDE_PATH.slice(0, 4),
]);
export const DOOR_SPAWN = new THREE.Vector3(-0.8, 0, -1.2); // where the traveler appears when leaving the cabin
export const BOUNDS = { minX: -11, maxX: 11, minZ: -11, maxZ: 13.5 };

function distToPath(x, z) {
  let best = 1e9;
  for (let i = 0; i <= 60; i++) {
    const p = PATH.getPoint(i / 60);
    best = Math.min(best, Math.hypot(p.x - x, p.z - z));
  }
  return best;
}

export function buildExterior(scene) {
  const group = new THREE.Group();
  group.name = 'exterior';
  scene.add(group);
  const obstacles = [], walls = [], trees = [];

  // ---------- ground and trodden path ----------
  const groundGeo = new THREE.PlaneGeometry(70, 70, 70, 70);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const calm = Math.min(1, Math.max(0, (Math.hypot(x - 1, z - 2) - 9) / 6)); // the clearing stays flat
    gp.setY(i, (Math.sin(x * 0.7) * Math.cos(z * 0.5) * 0.05 + (rand() - 0.5) * 0.03) * (0.3 + calm) + calm * 0.25 * Math.sin(x * 0.3 + z * 0.2));
  }
  groundGeo.computeVertexNormals();
  const ground = add(group, groundGeo, flat('#b9c6d8'), [0, 0, 0], { cast: false });
  ground.name = 'suelo';

  // Path ribbon: slightly darker, packed snow.
  const pts = PATH.getSpacedPoints(80);
  const pathPos = [], pathIdx = [];
  pts.forEach((p, i) => {
    const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const side = new THREE.Vector3(-t.z, 0, t.x);
    const w = 0.55 + 0.08 * Math.sin(i * 1.7);
    pathPos.push(p.x + side.x * w, 0.13, p.z + side.z * w, p.x - side.x * w, 0.13, p.z - side.z * w);
    if (i) { const k = i * 2; pathIdx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const pathGeo = new THREE.BufferGeometry();
  pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathPos, 3));
  pathGeo.setIndex(pathIdx);
  pathGeo.computeVertexNormals();
  add(group, pathGeo, flat('#8494ab', { polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }), [0, 0, 0], { cast: false });

  // ---------- the cabin ----------
  const cabin = new THREE.Group();
  cabin.position.set(CABIN.x, 0, CABIN.z);
  group.add(cabin);
  const LOGS = ['#4b4440', '#544c46', '#463f3a'];
  const logR = 0.13, rows = 8;
  // A log wall along x (front/back) or z (sides), with rectangular openings.
  function logWall(axis, at, from, to, openings = []) {
    for (let row = 0; row < rows; row++) {
      const y = logR + row * logR * 2 * 0.95 + (axis === 'z' ? logR * 0.95 : 0);
      let cuts = [[from, to]];
      for (const o of openings) {
        if (y + logR < o.bottom || y - logR > o.top) continue;
        cuts = cuts.flatMap(([a, b]) => (o.end <= a || o.start >= b) ? [[a, b]] : [[a, o.start], [o.end, b]].filter(([p, q]) => q - p > 0.05));
      }
      for (const [a, b] of cuts) {
        const len = b - a + (a === from ? 0.25 : 0) + (b === to ? 0.25 : 0);
        const mid = (a + b) / 2 + (a === from ? -0.125 : 0) + (b === to ? 0.125 : 0);
        const geo = jitter(new THREE.CylinderGeometry(logR, logR, len, 7), 0.012);
        const log = add(cabin, geo, flat(LOGS[(((row + Math.round(a * 3)) % 3) + 3) % 3]));
        if (axis === 'x') { log.rotation.z = Math.PI / 2; log.position.set(mid, y, at); }
        else { log.rotation.x = Math.PI / 2; log.position.set(at, y, mid); }
      }
    }
  }
  const { hx, hz, wall, ridge } = CABIN;
  const winFront = { start: 0.35, end: 1.45, bottom: 0.95, top: 1.85 };
  logWall('x', hz, -hx, hx, [{ start: DOOR.x0, end: DOOR.x1, bottom: 0, top: 2.0 }, winFront]);
  logWall('x', -hz, -hx, hx);
  logWall('z', hx, -hz, hz, [{ start: -0.5, end: 0.5, bottom: 1.0, top: 1.8 }]);
  logWall('z', -hx, -hz, hz);
  // Dark interior box so gaps never show the void.
  add(cabin, new THREE.BoxGeometry(hx * 2 - 0.2, wall, hz * 2 - 0.2), new THREE.MeshBasicMaterial({ color: '#0c0f16' }), [0, wall / 2, 0], { cast: false });

  // Gables (triangles under the roof on the ±x sides).
  const gable = new THREE.Shape([new THREE.Vector2(-hz - 0.05, 0), new THREE.Vector2(hz + 0.05, 0), new THREE.Vector2(0, ridge - wall)]);
  for (const s of [-1, 1]) {
    const g = add(cabin, new THREE.ExtrudeGeometry(gable, { depth: 0.2, bevelEnabled: false }), flat('#463f3a'));
    g.rotation.y = Math.PI / 2;
    g.position.set(s * hx - 0.1, wall, 0);
  }
  // Roof: two slabs with a thick snow blanket and icicles along the eaves.
  const pitch = Math.atan2(ridge - wall, hz);
  const slabLen = Math.hypot(ridge - wall, hz) + 0.55;
  for (const s of [-1, 1]) {
    const slope = new THREE.Group();
    slope.position.set(0, ridge, 0);
    slope.rotation.x = s * pitch;
    cabin.add(slope);
    add(slope, new THREE.BoxGeometry(hx * 2 + 0.9, 0.12, slabLen), flat('#3d3632'), [0, -0.02, s * slabLen / 2]);
    add(slope, jitter(new THREE.BoxGeometry(hx * 2 + 0.95, 0.2, slabLen + 0.04, 6, 1, 4), 0.03), flat('#dce5f0'), [0, 0.13, s * slabLen / 2]);
    if (s > 0) {
      for (let i = 0; i < 26; i++) {
        const ic = add(slope, new THREE.ConeGeometry(0.03, range(0.1, 0.32), 4), flat('#cfe0f2', { transparent: true, opacity: 0.85 }), [-hx - 0.4 + i * (hx * 2 + 0.8) / 25, -0.2, slabLen - 0.02], { cast: false });
        ic.rotation.x = Math.PI - pitch;
      }
    }
  }
  // Chimney on the -x gable, with smoke.
  const chim = new THREE.Group();
  chim.position.set(-hx - 0.35, 0, -0.5);
  cabin.add(chim);
  for (let y = 0; y < 4.4; y += 0.28) {
    for (const dx of [-0.2, 0.2]) add(chim, jitter(new THREE.BoxGeometry(0.42, 0.26, 0.82), 0.02), flat(rand() > 0.5 ? '#5d6675' : '#525a68'), [dx * (y > 2.6 ? 0.6 : 1), y + 0.13, 0]);
  }
  add(chim, new THREE.BoxGeometry(0.62, 0.12, 0.72), flat('#dce5f0'), [0, 4.46, 0]);
  obstacles.push({ x: CABIN.x - hx - 0.35, z: CABIN.z - 0.5, r: 0.55 });

  // Door: planks on a hinge, a warm crack of light beneath it.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(DOOR.x0 + 0.02, 0, hz + 0.02);
  cabin.add(doorPivot);
  const dW = DOOR.x1 - DOOR.x0 - 0.04;
  for (let i = 0; i < 5; i++) add(doorPivot, new THREE.BoxGeometry(dW / 5 - 0.012, 1.98, 0.07), flat(['#57504a', '#5e5650', '#524b45'][i % 3]), [dW / 5 * (i + 0.5), 0.99, 0]);
  for (const y of [0.35, 1.6]) add(doorPivot, new THREE.BoxGeometry(dW * 0.94, 0.06, 0.03), flat('#2a2522'), [dW / 2, y, 0.05]);
  add(doorPivot, new THREE.TorusGeometry(0.045, 0.01, 4, 8), flat('#2a2522'), [dW - 0.12, 1.0, 0.07]);
  const warm = new THREE.MeshBasicMaterial({ color: '#e99a45' });
  add(cabin, new THREE.BoxGeometry(dW, 1.98, 0.02), warm, [(DOOR.x0 + DOOR.x1) / 2, 0.99, hz - 0.08], { cast: false }); // light behind the door
  // Frame and porch.
  for (const x of [DOOR.x0 - 0.06, DOOR.x1 + 0.06]) add(cabin, new THREE.BoxGeometry(0.1, 2.1, 0.12), flat('#2f2a27'), [x, 1.05, hz + 0.04]);
  add(cabin, new THREE.BoxGeometry(DOOR.x1 - DOOR.x0 + 0.3, 0.12, 0.14), flat('#2f2a27'), [(DOOR.x0 + DOOR.x1) / 2, 2.06, hz + 0.04]);
  add(cabin, jitter(new THREE.BoxGeometry(2.0, 0.07, 0.7, 4, 1, 2), 0.01), flat('#4d4640'), [(DOOR.x0 + DOOR.x1) / 2 + 0.3, 0.035, hz + 0.42]);

  // Hanging lantern by the door: the amber that says "this way in".
  const hook = add(cabin, new THREE.BoxGeometry(0.04, 0.04, 0.3), flat('#2a2f38'), [DOOR.x1 + 0.3, 2.0, hz + 0.15]);
  hook.castShadow = false;
  const doorLantern = buildLantern();
  doorLantern.position.set(DOOR.x1 + 0.3, 2.0, hz + 0.28);
  doorLantern.scale.setScalar(1.5);
  cabin.add(doorLantern);
  const dl = doorLantern.getObjectByName('linterna_luz');
  Object.assign(dl, { intensity: 6, distance: 5, decay: 1.4 });

  // Windows: warm panes with a cross frame and a snowy sill.
  const windowLights = [];
  function windowAt(x, z, rotY, w, h, y) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    cabin.add(g);
    add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#e99a45' }), [0, 0, -0.02], { cast: false });
    for (const [bw, bh, bx, by] of [[w + 0.12, 0.08, 0, h / 2], [w + 0.12, 0.08, 0, -h / 2], [0.08, h, -w / 2, 0], [0.08, h, w / 2, 0], [0.05, h, 0, 0], [w, 0.05, 0, 0]]) {
      add(g, new THREE.BoxGeometry(bw, bh, 0.08), flat('#2f2a27'), [bx, by, 0.02]);
    }
    add(g, jitter(new THREE.BoxGeometry(w + 0.2, 0.08, 0.2), 0.01), flat('#dce5f0'), [0, -h / 2 - 0.06, 0.1]);
    const l = new THREE.PointLight('#ffb062', 2.2, 5, 1.6);
    l.position.set(0, 0, 0.6);
    g.add(l);
    windowLights.push(l);
  }
  windowAt((winFront.start + winFront.end) / 2, hz + 0.02, 0, winFront.end - winFront.start - 0.1, winFront.top - winFront.bottom - 0.1, (winFront.top + winFront.bottom) / 2);
  windowAt(hx + 0.02, 0, Math.PI / 2, 0.9, 0.7, 1.4);

  // Woodpile under the eave on the +x side, snow on top.
  for (let i = 0; i < 18; i++) {
    const row = Math.floor(i / 6), col = i % 6;
    const log = add(cabin, jitter(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 6), 0.01), flat(LOGS[i % 3]), [hx + 0.4, 0.1 + row * 0.17, -1.6 + col * 0.19 + (row % 2) * 0.09]);
    log.rotation.z = Math.PI / 2;
  }
  add(cabin, jitter(new THREE.BoxGeometry(0.75, 0.08, 1.15, 2, 1, 3), 0.02), flat('#dce5f0'), [hx + 0.4, 0.55, -1.1]);
  obstacles.push({ x: CABIN.x + hx + 0.4, z: CABIN.z - 1.1, r: 0.6 });

  // Cabin walls as collision segments; the doorway is a gap the traveler can step into.
  const cz = CABIN.z, cx = CABIN.x;
  walls.push(
    { ax: cx - hx, az: FRONT_Z, bx: cx + DOOR.x0, bz: FRONT_Z, r: 0.15 },
    { ax: cx + DOOR.x1, az: FRONT_Z, bx: cx + hx, bz: FRONT_Z, r: 0.15 },
    { ax: cx - hx, az: cz - hz, bx: cx + hx, bz: cz - hz, r: 0.15 },
    { ax: cx - hx, az: cz - hz, bx: cx - hx, bz: FRONT_Z, r: 0.15 },
    { ax: cx + hx, az: cz - hz, bx: cx + hx, bz: FRONT_Z, r: 0.15 },
    { ax: cx + DOOR.x0, az: FRONT_Z, bx: cx + DOOR.x0, bz: FRONT_Z - 0.6, r: 0.05 },
    { ax: cx + DOOR.x1, az: FRONT_Z, bx: cx + DOOR.x1, bz: FRONT_Z - 0.6, r: 0.05 },
  );

  // ---------- fence along the right of the path ----------
  const fence = [[4.2, -1.2], [6.6, 0.6], [7.6, 3.2]];
  for (let k = 0; k < fence.length - 1; k++) {
    const [ax, az] = fence[k], [bx, bz] = fence[k + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const n = Math.ceil(len / 0.9);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      add(group, jitter(new THREE.BoxGeometry(0.1, 0.9, 0.1), 0.01), flat('#3e3834'), [ax + (bx - ax) * t, 0.45, az + (bz - az) * t]).rotation.y = ang;
      add(group, new THREE.BoxGeometry(0.14, 0.06, 0.14), flat('#dce5f0'), [ax + (bx - ax) * t, 0.93, az + (bz - az) * t]);
    }
    for (const y of [0.35, 0.7]) {
      const rail = add(group, jitter(new THREE.BoxGeometry(0.05, 0.07, len), 0.01), flat('#4a433d'), [(ax + bx) / 2, y, (az + bz) / 2]);
      rail.rotation.y = ang;
    }
    walls.push({ ax, az, bx, bz, r: 0.08 });
  }

  // ---------- pines and rocks, kept off the path, the clearing and the cabin ----------
  function pine(x, z, s) {
    const treeMat = flat('#3a5068', { transparent: true }), snowMat = flat('#d4deea', { transparent: true }), barkMat = flat('#3a2f2a', { transparent: true });
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    add(g, new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 0.6 * s, 5), barkMat, [0, 0.3 * s, 0]);
    const spin = rand() * 3;
    for (let k = 0; k < 3; k++) {
      const r = (0.9 - k * 0.22) * s, h = (0.95 - k * 0.12) * s, y = (0.55 + k * 0.55) * s;
      add(g, jitter(new THREE.ConeGeometry(r, h, 6), 0.04 * s), treeMat, [0, y + h / 2, 0]).rotation.y = spin + k;
      add(g, new THREE.ConeGeometry(r * 0.62, h * 0.42, 6), snowMat, [0, y + h * 0.82, 0]).rotation.y = spin + k;
    }
    add(g, jitter(new THREE.CylinderGeometry(0.5 * s, 0.7 * s, 0.12, 7), 0.03), flat('#c9d5e3'), [0, 0.03, 0], { cast: false }); // snow mound
    group.add(g);
    obstacles.push({ x, z, r: 0.35 * s });
    trees.push({ g, x, z, s, mats: [treeMat, snowMat, barkMat], fade: 1 });
  }
  function rock(x, z, s) {
    const geo = new THREE.DodecahedronGeometry(0.4 * s, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.1, p.getY(i)) * 0.7);
    geo.computeVertexNormals();
    const m = add(group, geo, flat('#5a6476'), [x, 0.05, z]);
    m.rotation.y = rand() * 6;
    add(group, new THREE.SphereGeometry(0.28 * s, 5, 3, 0, Math.PI * 2, 0, Math.PI / 2), flat('#d4deea'), [x, 0.05 + 0.18 * s, z], { cast: false }).scale.y = 0.4;
    obstacles.push({ x, z, r: 0.4 * s });
  }
  const free = (x, z, pad) => distToPath(x, z) > 1.3 + pad
    && !(Math.abs(x - CABIN.x) < hx + 1.4 + pad && Math.abs(z - CABIN.z) < hz + 1.6 + pad)
    && Math.hypot(x - 2.5, z - 4.5) > 3.2 + pad
    && Math.hypot(x - START.x, z - START.z) > 2.6 + pad
    && !(x > CABIN.x - hx - 1.6 && x < CABIN.x + hx + 2.5 && z > FRONT_Z && z < FRONT_Z + 4.5 + pad); // keep the facade in view
  let placed = 0, tries = 0;
  while (placed < 150 && tries++ < 3000) {
    const x = range(-16, 16), z = range(-16, 18), s = range(0.9, 1.9);
    if (!free(x, z, s * 0.4)) continue;
    if (obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.4 * s + 0.25)) continue;
    pine(x, z, s);
    placed++;
  }
  for (let i = 0, t = 0; i < 16 && t < 600; t++) {
    const x = range(-9, 9), z = range(-9, 12), s = range(0.5, 1.3);
    if (!free(x, z, 0) && distToPath(x, z) < 1.0) continue;
    if (distToPath(x, z) < 1.0 || obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.5 * s)) continue;
    if (Math.abs(x - CABIN.x) < hx + 0.8 && Math.abs(z - CABIN.z) < hz + 0.9) continue;
    rock(x, z, s);
    i++;
  }

  // ---------- chimney smoke ----------
  const SMOKE = 14;
  const smoke = [];
  const smokeMat = new THREE.MeshStandardMaterial({ color: '#7d8798', flatShading: true, transparent: true, opacity: 0.5, depthWrite: false });
  for (let i = 0; i < SMOKE; i++) {
    const m = add(group, new THREE.IcosahedronGeometry(0.22, 0), smokeMat.clone(), [0, 0, 0], { cast: false, receive: false });
    smoke.push({ m, t: i / SMOKE });
  }
  const smokeBase = new THREE.Vector3(CABIN.x - hx - 0.35, 4.6, CABIN.z - 0.5);

  // ---------- door trigger and animation ----------
  let doorOpen = 0, doorGoal = 0;
  const inDoorway = p => p.x > cx + DOOR.x0 + 0.1 && p.x < cx + DOOR.x1 - 0.1 && p.z < FRONT_Z - 0.05;
  const nearDoor = p => Math.hypot(p.x - (cx + (DOOR.x0 + DOOR.x1) / 2), p.z - (FRONT_Z + 0.5)) < 1.3;

  return {
    group, ground, obstacles, walls, trees,
    doorCenter: new THREE.Vector3(cx + (DOOR.x0 + DOOR.x1) / 2, 1.2, FRONT_Z + 0.2),
    inDoorway, nearDoor,
    setDoor(open) { doorGoal = open ? 1 : 0; },
    update(t, dt) {
      doorOpen += (doorGoal - doorOpen) * (1 - Math.exp(-dt * 6));
      doorPivot.rotation.y = -doorOpen * 1.6;
      for (const s of smoke) {
        s.t = (s.t + dt * 0.09) % 1;
        const k = s.t;
        s.m.position.copy(smokeBase).add(new THREE.Vector3(k * 2.2 + Math.sin(t + k * 9) * 0.15, k * 2.6, k * 0.8));
        s.m.scale.setScalar(0.5 + k * 2.2);
        s.m.material.opacity = 0.42 * Math.sin(Math.PI * k);
        s.m.rotation.set(k * 3, k * 2, 0);
      }
      const flick = 0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 5.3);
      dl.intensity = 6 * flick;
      for (const l of windowLights) l.intensity = 2.2 * (0.95 + 0.05 * Math.sin(t * 7));
    },
  };
}
