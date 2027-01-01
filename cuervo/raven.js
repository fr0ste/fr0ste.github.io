import * as THREE from 'three';

// Low-poly perched raven built from primitives. Units: meters, origin between the feet, facing +Z.
// Named parts so the site can animate them: cuervo_cabeza, cuervo_ala_izq/der, cuervo_cola.

const BODY = '#232d3f';
const BEAK = '#2c3038';

function jitter(geometry, amount, seed = 1) {
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = `${Math.round(v.x * 1000)},${Math.round(v.y * 1000)},${Math.round(v.z * 1000)}`;
    let h = seed;
    for (let c = 0; c < k.length; c++) h = Math.imul(h ^ k.charCodeAt(c), 2654435761);
    const r = n => (((h = Math.imul(h ^ (h >>> 15), 2246822507 + n)) >>> 0) / 4294967295 - 0.5) * 2;
    p.setXYZ(i, v.x + r(1) * amount, v.y + r(2) * amount, v.z + r(3) * amount);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, metalness: 0.05, ...extra });

function lathe(profile, segments) {
  return new THREE.LatheGeometry(profile.map(([y, r]) => new THREE.Vector2(r, y)), segments);
}

// Flat polygon (XY plane) extruded to a thin slab centered on Z.
function slab(points, depth) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function buildRaven() {
  const root = new THREE.Group();
  root.name = 'cuervo';
  const body = mat(BODY);

  // Body: egg along its own axis, tilted so the chest leans forward.
  const torso = new THREE.Mesh(
    jitter(lathe([
      [-0.17, 0.0], [-0.15, 0.04], [-0.08, 0.085], [0.0, 0.095], [0.08, 0.088], [0.13, 0.065], [0.17, 0.0],
    ], 8), 0.006, 2),
    body,
  );
  torso.position.set(0, 0.22, -0.01);
  torso.rotation.x = 0.72;
  torso.name = 'cuervo_cuerpo';
  root.add(torso);

  // Head with beak and eyes, grouped so it can turn.
  const head = new THREE.Group();
  head.name = 'cuervo_cabeza';
  head.position.set(0, 0.355, 0.115);
  const skull = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.06, 1), 0.004, 5), body);
  skull.scale.set(0.78, 0.82, 1.15);
  head.add(skull);

  // Thick raven beak: wide base merging into the head, slight downward curve via tilt.
  const beakGeo = new THREE.ConeGeometry(0.03, 0.12, 5);
  beakGeo.rotateX(Math.PI / 2);
  const beak = new THREE.Mesh(jitter(beakGeo, 0.002, 9), mat(BEAK));
  beak.scale.set(0.75, 0.9, 1);
  beak.position.set(0, -0.006, 0.11);
  beak.rotation.x = 0.14;
  head.add(beak);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), mat('#05070a', { roughness: 0.2, metalness: 0.3 }));
    eye.position.set(side * 0.04, 0.012, 0.04);
    head.add(eye);
  }
  root.add(head);

  // Throat hackles: a few pointed shaggy feathers under the beak.
  for (const [x, y, z, s] of [[0, 0.315, 0.13, 1], [-0.025, 0.31, 0.12, 0.8], [0.025, 0.31, 0.12, 0.8], [0, 0.29, 0.12, 0.7]]) {
    const hackle = new THREE.Mesh(new THREE.ConeGeometry(0.018 * s, 0.05 * s, 3), body);
    hackle.position.set(x, y, z);
    hackle.rotation.set(Math.PI - 0.5, 0, 0);
    root.add(hackle);
  }

  // Folded wings: long flat slabs along the flanks, tips crossing toward the tail.
  const wingShape = [[0, 0.02], [0.06, 0.065], [0.17, 0.06], [0.27, 0.015], [0.32, -0.02], [0.22, -0.035], [0.1, -0.045], [0.02, -0.03]];
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(jitter(slab(wingShape, 0.028), 0.004, 13 + side), body);
    wing.name = side < 0 ? 'cuervo_ala_izq' : 'cuervo_ala_der';
    wing.position.set(side * 0.07, 0.31, 0.06);
    wing.rotation.set(-0.58, Math.PI / 2 + side * 0.14, side * 0.12, 'XYZ');
    root.add(wing);
  }

  // Tail fan pointing back and down.
  const tail = new THREE.Mesh(
    jitter(slab([[-0.04, 0.02], [0.04, 0.02], [0.07, -0.2], [0.045, -0.27], [0, -0.3], [-0.045, -0.27], [-0.07, -0.2]], 0.026), 0.003, 21), // long wedge, raven-like
    body,
  );
  tail.name = 'cuervo_cola';
  tail.position.set(0, 0.15, -0.1);
  tail.rotation.x = 1.35; // angled back past the wing tips
  root.add(tail);

  // Legs and feet.
  const claw = mat(BEAK);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.15, 4), claw);
    // Tops sink into the belly so the legs read as attached.
    leg.position.set(side * 0.03, 0.075, -0.035);
    root.add(leg);
    for (const a of [-0.35, 0, 0.35]) {
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.045), claw);
      toe.position.set(side * 0.03 + Math.sin(a) * 0.02, 0.004, -0.035 + Math.cos(a) * 0.02);
      toe.rotation.y = a;
      root.add(toe);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.03), claw);
    back.position.set(side * 0.03, 0.004, -0.055);
    root.add(back);
  }

  return root;
}
