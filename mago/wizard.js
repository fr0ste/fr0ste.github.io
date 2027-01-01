import * as THREE from 'three';

// Low-poly hooded wizard built from primitives. Units: meters, origin at feet, facing +Z.
// Named parts so the site can animate them: mago_cuerpo, mago_capucha, mago_manga_izq/der.

const NAVY = '#2c3a50';
const NAVY_DARK = '#222d3f';
const ROPE = '#7d7660';

// Deterministic jitter keyed on position, so seam vertices that share a position move together.
export function jitter(geometry, amount, seed = 1) {
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = `${Math.round(v.x * 1000)},${Math.round(v.y * 1000)},${Math.round(v.z * 1000)}`;
    let h = seed;
    for (let c = 0; c < k.length; c++) h = Math.imul(h ^ k.charCodeAt(c), 2654435761);
    const r = n => (((h = Math.imul(h ^ (h >>> 15), 2246822507 + n)) >>> 0) / 4294967295 - 0.5) * 2;
    p.setXYZ(i, v.x + r(1) * amount, v.y + r(2) * amount * 0.6, v.z + r(3) * amount);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Reshape a lathe in polar coordinates around the Y axis (angle 0 = front, +Z).
export function warpPolar(geometry, fn) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    let a = Math.atan2(x, z);
    if (a < 0) a += Math.PI * 2;
    const [r2, a2] = fn(r, a, y);
    p.setXYZ(i, Math.sin(a2) * r2, y, Math.cos(a2) * r2);
  }
}

const mat = (color, side = THREE.FrontSide) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, metalness: 0, side });

export function lathe(profile, segments, phiStart = 0, phiLength = Math.PI * 2) {
  return new THREE.LatheGeometry(profile.map(([y, r]) => new THREE.Vector2(r, y)), segments, phiStart, phiLength);
}

// pose 'hoja' = A-pose for the turnaround sheet; 'escena' = arms down, right hand raised for the lantern.
const POSES = {
  hoja: { izq: [-0.12, -0.5], der: [-0.12, 0.5] },
  escena: { izq: [0.05, -0.14], der: [-0.7, 0.38] },
};

export function buildWizard({ pose = 'hoja' } = {}) {
  const root = new THREE.Group();
  root.name = 'mago';

  // Robe: wide at the floor, narrowing to the shoulders.
  const robeGeo = lathe([
    [0.0, 0.0], [0.0, 0.40], [0.06, 0.41], [0.45, 0.35], [0.85, 0.27],
    [1.02, 0.22], [1.22, 0.22], [1.38, 0.19], [1.47, 0.11], [1.52, 0.0],
  ], 14);
  // Vertical folds that deepen toward the hem.
  warpPolar(robeGeo, (r, a, y) => [r * (1 + 0.11 * Math.max(0, 1 - y / 1.15) * Math.cos(a * 7)), a]);
  const robe = new THREE.Mesh(jitter(robeGeo, 0.01, 3), mat(NAVY));
  robe.name = 'mago_cuerpo';
  root.add(robe);

  // Feet peeking out at the front.
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.16), mat(NAVY_DARK));
    foot.position.set(side * 0.11, 0.03, 0.33);
    root.add(foot);
  }

  // Shoulder cape, open at the front.
  const capeGeo = lathe([
    [1.53, 0.12], [1.47, 0.2], [1.36, 0.3], [1.2, 0.38], [1.17, 0.385],
  ], 12, 0.04, Math.PI * 2 - 0.08);
  // Open a V at the front: the gap widens toward the cape's lower edge.
  warpPolar(capeGeo, (r, a, y) => {
    const t = (1.53 - y) / 0.36;
    const signed = a > Math.PI ? a - Math.PI * 2 : a;
    const push = 0.75 * t * Math.max(0, 1 - Math.abs(signed) / 1.3);
    return [r, signed + Math.sign(signed) * push];
  });
  const cape = new THREE.Mesh(jitter(capeGeo, 0.01, 5), mat(NAVY, THREE.DoubleSide));
  cape.name = 'mago_capa';
  root.add(cape);

  // Hood: closed lathe shell with an oval opening cut at the front; tip pulled back.
  // The dark inner side shows through the opening as a face lost in shadow.
  const hoodGeo = lathe([
    [0.0, 0.12], [0.04, 0.17], [0.1, 0.19], [0.17, 0.195], [0.24, 0.18],
    [0.3, 0.15], [0.36, 0.09], [0.42, 0.0],
  ], 14, 0.02, Math.PI * 2 - 0.04);
  const hp = hoodGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const y = hp.getY(i);
    hp.setZ(i, hp.getZ(i) - y * y * 0.7);
  }
  // Oval opening: a thin front seam that bulges open at face height and closes at chin and tip.
  warpPolar(hoodGeo, (r, a, y) => {
    const signed = a > Math.PI ? a - Math.PI * 2 : a;
    const t = Math.min(1, Math.max(0, (y - 0.03) / 0.3));
    const open = 0.62 * Math.sin(Math.PI * t) ** 0.8;
    return [r, signed + Math.sign(signed) * open * Math.max(0, 1 - Math.abs(signed) / 1.6)];
  });
  jitter(hoodGeo, 0.008, 7);
  const hood = new THREE.Group();
  hood.name = 'mago_capucha';
  hood.position.set(0, 1.44, 0.01);
  hood.add(
    new THREE.Mesh(hoodGeo, mat(NAVY)),
    new THREE.Mesh(hoodGeo, new THREE.MeshBasicMaterial({ color: '#03050a', side: THREE.BackSide })),
  );
  root.add(hood);

  // Bell sleeves, pivoting at the shoulder; inner dark disc hides the hollow.
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'mago_manga_izq' : 'mago_manga_der';
    arm.position.set(side * 0.2, 1.36, 0);
    const [rx, rz] = POSES[pose][side < 0 ? 'izq' : 'der'];
    arm.rotation.set(rx, 0, rz);
    const len = 0.62;
    const sleeveGeo = new THREE.CylinderGeometry(0.075, 0.14, len, 8, 2, true);
    sleeveGeo.translate(0, -len / 2, 0);
    const sleeve = new THREE.Mesh(jitter(sleeveGeo, 0.01, 11 + side), mat(NAVY, THREE.DoubleSide));
    const cuff = new THREE.Mesh(new THREE.CircleGeometry(0.13, 8), new THREE.MeshBasicMaterial({ color: '#05070c', side: THREE.DoubleSide }));
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -len + 0.02;
    arm.add(sleeve, cuff);
    const hand = new THREE.Object3D();
    hand.name = side < 0 ? 'mago_mano_izq' : 'mago_mano_der';
    hand.position.y = -len + 0.04;
    arm.add(hand);
    root.add(arm);
  }

  // Rope belt with a hanging knot.
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.016, 4, 14), mat(ROPE));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.03;
  root.add(belt);
  for (const [dx, len] of [[0.05, 0.34], [0.085, 0.28]]) {
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), mat(ROPE));
    end.position.set(dx, 1.03 - len / 2, 0.215);
    root.add(end);
  }

  return root;
}
