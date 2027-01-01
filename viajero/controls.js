import * as THREE from 'three';

// Movement for the traveler under an isometric camera.
// - Keyboard: WASD / arrows, relative to the screen (up = away from the camera).
// - Pointer: click or tap a spot to walk there; hold and drag to steer continuously.
// Collisions are circles (trees, rocks, furniture) and optional segments (walls).

const UP = new THREE.Vector3(-1, 0, -1).normalize();    // screen up, on the ground
const RIGHT = new THREE.Vector3(1, 0, -1).normalize();  // screen right, on the ground
const RADIUS = 0.18;
const WALK = 1.7, ACCEL = 9, TURN = 10;

export function createControls({ camera, dom, ground, obstacles = [], walls = [], rig, bounds = null, onPick = null, route = null }) {
  const keys = new Set();
  const vel = new THREE.Vector3();
  let target = null;      // click-to-move destination
  let queue = [];         // further waypoints after target (routing around furniture)
  let holding = false;    // pointer held: steer toward it every frame
  let enabled = true;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const root = rig.root;

  const KEYMAP = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  addEventListener('keydown', e => {
    if (!enabled || e.target.closest?.('input, textarea, button, a')) return;
    const k = KEYMAP[e.code];
    if (k) { keys.add(k); target = null; queue = []; e.preventDefault(); }
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys.delete(k); });
  addEventListener('blur', () => keys.clear());

  function groundPoint(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const g = typeof ground === 'function' ? ground() : ground;
    const hit = raycaster.intersectObject(g, false)[0];
    return hit ? hit.point.setY(0) : null;
  }
  dom.addEventListener('pointerdown', e => {
    if (!enabled || e.button > 0) return;
    if (onPick?.(e)) return; // an object was clicked: the world decides where to walk
    const p = groundPoint(e);
    if (p) { setTarget(p); holding = true; dom.setPointerCapture(e.pointerId); }
  });
  dom.addEventListener('pointermove', e => { if (holding) { const p = groundPoint(e); if (p) setTarget(p); } });
  function setTarget(p) {
    const pts = route ? route(root.position.clone(), p.clone().setY(0)) : [p.clone().setY(0)];
    target = pts.shift() ?? null;
    queue = pts;
  }
  const release = () => { holding = false; };
  dom.addEventListener('pointerup', release);
  dom.addEventListener('pointercancel', release);

  function collide(pos) {
    for (const o of obstacles) {
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), min = o.r + RADIUS;
      if (d < min && d > 1e-5) { pos.x = o.x + (dx / d) * min; pos.z = o.z + (dz / d) * min; }
    }
    for (const w of walls) { // segment {ax, az, bx, bz}
      const ex = w.bx - w.ax, ez = w.bz - w.az, len2 = ex * ex + ez * ez;
      const t = Math.max(0, Math.min(1, ((pos.x - w.ax) * ex + (pos.z - w.az) * ez) / len2));
      const cx = w.ax + ex * t, cz = w.az + ez * t;
      const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz), min = RADIUS + (w.r ?? 0.08);
      if (d < min && d > 1e-5) { pos.x = cx + (dx / d) * min; pos.z = cz + (dz / d) * min; }
    }
    if (bounds) {
      pos.x = Math.max(bounds.minX, Math.min(bounds.maxX, pos.x));
      pos.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, pos.z));
    }
  }

  const wish = new THREE.Vector3();
  function update(dt) {
    wish.set(0, 0, 0);
    if (enabled) {
      if (keys.has('u')) wish.add(UP);
      if (keys.has('d')) wish.sub(UP);
      if (keys.has('r')) wish.add(RIGHT);
      if (keys.has('l')) wish.sub(RIGHT);
      if (wish.lengthSq() === 0 && target) {
        wish.subVectors(target, root.position).setY(0);
        const d = wish.length();
        if (queue.length && d < 0.22) { target = queue.shift(); wish.divideScalar(Math.max(d, 1e-5)); } // pass through waypoints
        else if (d < 0.08 && !holding) { target = null; wish.set(0, 0, 0); }
        else if (d < 0.5 && !queue.length) wish.multiplyScalar(d / 0.5 / Math.max(d, 1e-5)); // slow down on arrival
        else wish.divideScalar(d);
      }
    }
    if (wish.lengthSq() > 1) wish.normalize();
    // Ease velocity toward the wished one.
    vel.lerp(wish.multiplyScalar(WALK), 1 - Math.exp(-dt * ACCEL));
    const before = root.position.clone();
    root.position.addScaledVector(vel, dt);
    collide(root.position);
    const moved = root.position.distanceTo(before);
    const speed = dt > 0 ? moved / dt : 0;
    // A blocked click-target is dropped so the traveler doesn't pace against a tree forever.
    if (target && vel.length() > 0.6 && speed < 0.15) { target = null; queue = []; }

    // Face the direction of travel.
    if (vel.lengthSq() > 0.01) {
      const want = Math.atan2(vel.x, vel.z);
      let diff = want - root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      root.rotation.y += diff * (1 - Math.exp(-dt * TURN));
    }
    return speed;
  }

  return {
    update,
    goTo(p) { setTarget(p); },
    stop() { target = null; queue = []; keys.clear(); vel.set(0, 0, 0); },
    get target() { return target; },
    set enabled(v) { enabled = v; if (!v) { keys.clear(); target = null; queue = []; } },
    get enabled() { return enabled; },
    velocity: vel,
  };
}
