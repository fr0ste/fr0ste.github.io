import * as THREE from 'three';
import { jitter, warpPolar, lathe } from '../mago/wizard.js';
import { buildLantern, hangUpright } from '../mago/lantern.js';

// The traveler: the visitor's character. Shorter than the wizard, a weathered grey-brown
// cloak, a muted wine scarf, a pack with a bedroll, and the lantern that lights the way.
// Units: meters, origin at the feet, facing +Z. Rigged with plain groups so a walk cycle
// can be driven procedurally (see TravelerRig.update).

const CLOAK = '#5c5448';
const CLOAK_DARK = '#4a433a';
const TUNIC = '#46505e';
const TROUSERS = '#3a404a';
const LEATHER = '#3b2f27';
const SCARF = '#7a3d40';
const GLOVE = '#2f2924';
const BEDROLL = '#6b6a5f';
const SKIN = '#d9ae90';
const SKIN_SHADE = '#b88a70';
const HAIR = '#2e241f';

const mat = (color, side = THREE.FrontSide) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, metalness: 0, side });

function part(geo, material, parent, [x, y, z] = [0, 0, 0], name) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  if (name) m.name = name;
  parent.add(m);
  return m;
}

function group(parent, [x, y, z] = [0, 0, 0], name) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (name) g.name = name;
  parent.add(g);
  return g;
}

const HIP = 0.72; // pelvis height: thigh 0.36 + shin 0.28 + boot 0.08

export function buildTraveler() {
  const root = new THREE.Group();
  root.name = 'viajero';
  const body = group(root, [0, 0, 0], 'viajero_cuerpo'); // bobs while walking
  const pelvis = group(body, [0, HIP, 0]);

  // ---------- legs: thigh pivots at the hip, shin at the knee ----------
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = group(pelvis, [side * 0.085, 0, 0], side < 0 ? 'viajero_muslo_izq' : 'viajero_muslo_der');
    const tg = new THREE.CylinderGeometry(0.082, 0.068, 0.36, 6);
    tg.translate(0, -0.18, 0);
    part(jitter(tg, 0.006, 20 + side), mat(TROUSERS), thigh);
    const knee = group(thigh, [0, -0.36, 0]);
    const sg = new THREE.CylinderGeometry(0.066, 0.058, 0.24, 6);
    sg.translate(0, -0.12, 0);
    part(jitter(sg, 0.006, 30 + side), mat(TROUSERS), knee);
    // Boot: cuff, shaft and a foot that points forward.
    part(new THREE.CylinderGeometry(0.074, 0.07, 0.05, 6), mat(LEATHER), knee, [0, -0.16, 0]);
    part(new THREE.CylinderGeometry(0.066, 0.07, 0.12, 6), mat(LEATHER), knee, [0, -0.22, 0]);
    part(new THREE.BoxGeometry(0.11, 0.075, 0.21), mat(LEATHER), knee, [0, -0.282, 0.04]);
    legs.push({ thigh, knee });
  }

  // ---------- torso: tunic, belt, cloak, scarf, hood, pack, arms ----------
  const torso = group(pelvis, [0, -0.02, 0], 'viajero_torso');

  // Tunic flares into a short skirt that covers the tops of the thighs.
  const tunicGeo = lathe([
    [-0.2, 0.0], [-0.2, 0.2], [-0.05, 0.185], [0.12, 0.175], [0.32, 0.19],
    [0.46, 0.19], [0.54, 0.15], [0.59, 0.07], [0.6, 0.0],
  ], 10);
  warpPolar(tunicGeo, (r, a, y) => [r * (y < 0 ? 1 + 0.06 * Math.cos(a * 5) : 1), a]);
  part(jitter(tunicGeo, 0.006, 41), mat(TUNIC), torso);
  const belt = part(new THREE.TorusGeometry(0.183, 0.018, 4, 12), mat(LEATHER), torso, [0, 0.03, 0]);
  belt.rotation.x = Math.PI / 2;
  part(new THREE.BoxGeometry(0.06, 0.05, 0.02), mat('#6d6a63'), torso, [0, 0.03, 0.19]); // buckle
  // Pouch on the left hip.
  part(new THREE.BoxGeometry(0.08, 0.1, 0.06), mat(LEATHER), torso, [-0.17, -0.03, 0.08]).rotation.y = -0.5;

  // Cloak: hangs from the shoulders, open at the front, pivots so it can trail behind.
  const cloakPivot = group(torso, [0, 0.58, 0], 'viajero_capa');
  const cloakGeo = lathe([
    [0.02, 0.1], [-0.04, 0.2], [-0.14, 0.255], [-0.4, 0.275], [-0.62, 0.3], [-0.74, 0.32],
  ], 12, 0.75, Math.PI * 2 - 1.5);
  // Soft vertical folds, deeper toward the hem.
  warpPolar(cloakGeo, (r, a, y) => [r * (1 + 0.07 * Math.min(1, -y / 0.7) * Math.cos(a * 6)), a]);
  part(jitter(cloakGeo, 0.008, 43), mat(CLOAK, THREE.DoubleSide), cloakPivot);

  // Pack with a rolled blanket on top, worn over the cloak.
  const pack = group(torso, [0, 0.33, -0.3], 'viajero_mochila');
  part(jitter(new THREE.BoxGeometry(0.3, 0.32, 0.14), 0.006, 47), mat(LEATHER), pack);
  part(new THREE.BoxGeometry(0.31, 0.11, 0.15), mat('#47382d'), pack, [0, 0.11, 0.005]); // flap
  const roll = part(new THREE.CylinderGeometry(0.07, 0.07, 0.38, 7), mat(BEDROLL), pack, [0, 0.23, 0]);
  roll.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(0.02, 0.145, 0.15), mat(LEATHER), pack, [s * 0.12, 0.23, 0]); // roll straps
    part(new THREE.BoxGeometry(0.045, 0.34, 0.02), mat(LEATHER), torso, [s * 0.1, 0.36, 0.178]).rotation.x = -0.12; // shoulder straps
  }

  // Scarf wrapped at the neck, one tail trailing behind in the wind.
  const scarf = part(new THREE.TorusGeometry(0.13, 0.06, 5, 10), mat(SCARF), torso, [0, 0.565, 0.0]);
  scarf.rotation.x = Math.PI / 2;
  scarf.scale.set(1, 1, 1.2);
  const tail = group(torso, [0.15, 0.56, -0.08], 'viajero_bufanda');
  const tg = new THREE.BoxGeometry(0.03, 0.34, 0.09, 1, 3, 1);
  tg.translate(0, -0.15, 0);
  part(jitter(tg, 0.008, 51), mat(SCARF), tail);
  tail.rotation.set(0.35, 0, 0.18);

  // Hood: the wizard's hood recipe, smaller, cloak-coloured, face lost in shadow.
  const hoodGeo = lathe([
    [0.0, 0.12], [0.04, 0.165], [0.1, 0.18], [0.17, 0.182], [0.23, 0.168],
    [0.29, 0.135], [0.33, 0.08], [0.37, 0.0],
  ], 12, 0.02, Math.PI * 2 - 0.04);
  const hp = hoodGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) { const y = hp.getY(i); hp.setZ(i, hp.getZ(i) - y * y * 0.9); }
  warpPolar(hoodGeo, (r, a, y) => {
    const signed = a > Math.PI ? a - Math.PI * 2 : a;
    const t = Math.min(1, Math.max(0, (y - 0.03) / 0.27));
    const open = 0.7 * Math.sin(Math.PI * t) ** 0.8;
    return [r, signed + Math.sign(signed) * open * Math.max(0, 1 - Math.abs(signed) / 1.6)];
  });
  jitter(hoodGeo, 0.007, 53);
  const hood = group(torso, [0, 0.57, 0.015], 'viajero_capucha');
  part(hoodGeo, mat(CLOAK_DARK), hood);
  part(hoodGeo, new THREE.MeshBasicMaterial({ color: '#03050a', side: THREE.BackSide }), hood);

  // Face inside the hood: unlike the wizard, the traveler is someone you can look at.
  // Chin tucked into the scarf, fringe of hair under the hood, two dark eyes.
  const headG = new THREE.IcosahedronGeometry(0.105, 1);
  headG.scale(0.92, 1.05, 0.95);
  const head = part(jitter(headG, 0.006, 55), mat(SKIN), hood, [0, 0.145, 0.035], 'viajero_cara');
  head.castShadow = false;
  for (const sx of [-1, 1]) {
    part(new THREE.BoxGeometry(0.024, 0.03, 0.012), new THREE.MeshBasicMaterial({ color: '#141821' }), hood, [sx * 0.036, 0.158, 0.128]);
    part(new THREE.BoxGeometry(0.04, 0.009, 0.01), mat(HAIR), hood, [sx * 0.038, 0.185, 0.124]).rotation.z = sx * -0.15; // brows
  }
  const nose = part(new THREE.ConeGeometry(0.014, 0.04, 4), mat(SKIN_SHADE), hood, [0, 0.135, 0.135]);
  nose.rotation.x = Math.PI / 2 + 0.3;
  const fringe = part(jitter(new THREE.BoxGeometry(0.2, 0.05, 0.08, 3, 1, 1), 0.01), mat(HAIR), hood, [0, 0.225, 0.085]);
  fringe.rotation.x = 0.35;
  for (const sx of [-1, 1]) part(new THREE.BoxGeometry(0.035, 0.11, 0.06), mat(HAIR), hood, [sx * 0.085, 0.165, 0.07]); // side locks

  // Arms pivot at the shoulder. The right one carries the lantern forward.
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = group(torso, [side * 0.205, 0.52, 0], side < 0 ? 'viajero_brazo_izq' : 'viajero_brazo_der');
    const ag = new THREE.CylinderGeometry(0.05, 0.062, 0.44, 6);
    ag.translate(0, -0.22, 0);
    part(jitter(ag, 0.006, 60 + side), mat(TUNIC), arm);
    part(new THREE.CylinderGeometry(0.058, 0.058, 0.06, 6), mat(GLOVE), arm, [0, -0.43, 0]); // glove cuff
    part(new THREE.BoxGeometry(0.075, 0.09, 0.06), mat(GLOVE), arm, [0, -0.5, 0.005]);
    const hand = group(arm, [0, -0.52, 0], side < 0 ? 'viajero_mano_izq' : 'viajero_mano_der');
    arm.rotation.z = side * 0.12;
    arms.push({ arm, hand });
  }

  const lantern = buildLantern();
  arms[1].hand.add(lantern);
  lantern.traverse(o => { if (o.isMesh) o.castShadow = false; });

  root.traverse(o => { if (o.isMesh) o.receiveShadow = true; });

  return new TravelerRig({ root, body, torso, legs, arms, cloakPivot, tail, hood, lantern });
}

// Procedural animation. `speed` in m/s drives a walk cycle whose phase advances with
// distance covered, so feet don't skate; at rest the traveler breathes and the lantern settles.
export class TravelerRig {
  constructor(parts) {
    Object.assign(this, parts);
    this.phase = 0;
    this.walk = 0; // 0 idle .. 1 full walk, eased
    this.swing = 0; // lantern pendulum angle
    this.swingVel = 0;
    this.time = 0;
    this.update(0, 0);
  }

  update(dt, speed) {
    this.time += dt;
    const target = Math.min(1, speed / 1.6);
    this.walk += (target - this.walk) * Math.min(1, dt * 8);
    const a = this.walk;
    this.phase += (speed * dt) / 0.62 * Math.PI; // one step per 0.62 m
    const p = this.phase;
    const s = Math.sin(p), c = Math.cos(p);

    // Legs: thigh swing, knee bends while the leg swings through.
    const [L, R] = this.legs;
    L.thigh.rotation.x = -s * 0.45 * a;
    R.thigh.rotation.x = s * 0.45 * a;
    L.knee.rotation.x = a * (0.08 + 0.85 * Math.max(0, c));
    R.knee.rotation.x = a * (0.08 + 0.85 * Math.max(0, -c));

    // Body: bob twice per cycle, lean into the walk, breathe at rest.
    this.body.position.y = a * 0.035 * Math.abs(c) - a * 0.02;
    this.torso.rotation.x = 0.1 * a;
    this.torso.rotation.y = s * 0.06 * a;
    const breath = Math.sin(this.time * 2.1) * (1 - a);
    this.torso.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.008);
    this.hood.rotation.x = -0.06 * a + breath * 0.02;

    // Arms: left swings opposite the left leg; right holds the lantern out front.
    const [AL, AR] = this.arms;
    AL.arm.rotation.x = s * 0.5 * a;
    AR.arm.rotation.x = -0.55 - s * 0.1 * a;

    // Cloak and scarf trail behind with speed, with a little wind flutter.
    const flutter = Math.sin(this.time * 6.3) * 0.5 + Math.sin(this.time * 9.7) * 0.5;
    this.cloakPivot.rotation.x = 0.28 * a + flutter * 0.025 * (0.4 + a);
    this.tail.rotation.x = 0.35 + 0.7 * a + flutter * 0.12 * (0.3 + a);

    // Lantern: hang straight down, then swing as a damped pendulum kicked by each step.
    hangUpright(this.lantern);
    const kick = -Math.cos(p * 2) * 2.2 * a;
    this.swingVel += (kick - this.swing * 22 - this.swingVel * 3.5) * dt;
    this.swing += this.swingVel * dt;
    this.lantern.rotateX(this.swing * 0.5);

    // Flame flicker.
    const light = this.lantern.getObjectByName('linterna_luz');
    if (light) light.intensity = light.userData.base ?? (light.userData.base = light.intensity);
    if (light) light.intensity = light.userData.base * (0.92 + 0.08 * Math.sin(this.time * 17) * Math.sin(this.time * 7.3));
  }
}
