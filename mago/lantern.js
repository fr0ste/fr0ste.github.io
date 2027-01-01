import * as THREE from 'three';

// Low-poly lantern. Origin at the top of the handle so it can hang from a hand.
// The flame is the only warm light source on the wizard: amber = interactive.

const IRON = '#2a2f38';
const AMBER = '#f2a541';

export function buildLantern() {
  const root = new THREE.Group();
  root.name = 'linterna';
  const iron = new THREE.MeshStandardMaterial({ color: IRON, flatShading: true, roughness: 0.6, metalness: 0.4 });

  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); root.add(o); return o; };

  const ring = add(new THREE.TorusGeometry(0.03, 0.006, 4, 8), iron, 0, -0.03, 0);
  ring.rotation.y = Math.PI / 2;
  add(new THREE.ConeGeometry(0.075, 0.06, 4), iron, 0, -0.09, 0).rotation.y = Math.PI / 4;
  add(new THREE.BoxGeometry(0.11, 0.015, 0.11), iron, 0, -0.125, 0);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    add(new THREE.BoxGeometry(0.012, 0.15, 0.012), iron, x * 0.048, -0.2, z * 0.048);
  }
  add(new THREE.BoxGeometry(0.12, 0.02, 0.12), iron, 0, -0.28, 0);

  const glass = add(
    new THREE.BoxGeometry(0.085, 0.13, 0.085),
    new THREE.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 1.6, transparent: true, opacity: 0.55, flatShading: true }),
    0, -0.2, 0,
  );
  glass.name = 'linterna_vidrio';
  const flame = add(
    new THREE.OctahedronGeometry(0.025, 0),
    new THREE.MeshBasicMaterial({ color: '#ffd27a' }),
    0, -0.21, 0,
  );
  flame.scale.y = 1.6;
  flame.name = 'linterna_llama';

  const light = new THREE.PointLight(AMBER, 0.8, 1.6, 2);
  light.position.set(0, -0.2, 0);
  light.name = 'linterna_luz';
  root.add(light);

  return root;
}

// Keep the lantern hanging straight down whatever the arm does.
export function hangUpright(lantern) {
  lantern.parent.updateWorldMatrix(true, false);
  const q = new THREE.Quaternion();
  lantern.parent.getWorldQuaternion(q);
  lantern.quaternion.copy(q.invert());
}
