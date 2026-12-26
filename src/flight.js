import { Box3, Object3D, MathUtils, Ray, Vector3 } from 'three';

export const STEP = 1 / 120;
const radius = new Vector3(.48, 1.05, .48);
const bounds = new Box3();
const ray = new Ray();
const hit = new Vector3();

export function trace(buildings, start, direction, range, padding = 0) {
  ray.set(start, direction);
  for (const box of buildings) {
    bounds.copy(box).expandByScalar(padding);
    if (bounds.containsPoint(start)) return 0;
    if (ray.intersectBox(bounds, hit)) range = Math.min(range, start.distanceTo(hit));
  }
  return range;
}

export function aim(buildings, camera, direction, player) {
  const distance = trace(buildings, camera, direction, Infinity);
  if (!Number.isFinite(distance)) return null;
  const point = camera.clone().addScaledVector(direction, distance);
  const line = point.clone().sub(player);
  const span = line.length();
  if (span < 2 || span > 95 || line.dot(direction) <= 0) return null;
  if (trace(buildings, player, line.normalize(), span) < span - .01) return null;
  return point;
}

export function makeFlight(buildings, onSound) {
  const position = new Vector3();
  const previous = new Vector3();
  const velocity = new Vector3();
  const radial = new Vector3();
  const wish = new Vector3();
  let anchor = null;
  let length = 0;
  let grounded = true;

  function reset() {
    position.set(0, radius.y, -8);
    previous.copy(position);
    velocity.setScalar(0);
    grounded = true;
    anchor = null;
  }

  function attach(point) {
    if (!point || anchor) return;
    anchor = point.clone();
    radial.subVectors(anchor, position);
    length = radial.length();
    velocity.addScaledVector(radial.normalize(), grounded ? 25 : 8);
    if (grounded) velocity.y = Math.max(10, velocity.y);
    grounded = false;
    onSound('attach');
  }

  function release() {
    if (!anchor) return;
    anchor = null;
    onSound('release');
  }

  function jump() {
    if (!grounded) return;
    velocity.y = 13;
    grounded = false;
  }

  function move(axis, delta) {
    if (!delta) return;
    position[axis] += delta;
    for (const box of buildings) {
      bounds.copy(box).expandByVector(radius);
      if (position.x <= bounds.min.x || position.x >= bounds.max.x ||
          position.y <= bounds.min.y || position.y >= bounds.max.y ||
          position.z <= bounds.min.z || position.z >= bounds.max.z) continue;
      position[axis] = delta > 0 ? bounds.min[axis] : bounds.max[axis];
      velocity[axis] = 0;
      if (axis === 'y' && delta < 0) grounded = true;
    }
  }

  function step(x, forward, yaw, guided = false) {
    if (!guided) accelerate(x, forward, yaw);
    integrate();
  }

  function accelerate(x, forward, yaw) {
    previous.copy(position);
    wish.set(x, 0, -forward).clampLength(0, 1).applyAxisAngle(Object3D.DEFAULT_UP, yaw);
    if (grounded && !anchor) {
      const speed = wish.length() < .65 ? 4 : 10;
      velocity.x = wish.x * speed;
      velocity.z = wish.z * speed;
    } else {
      velocity.addScaledVector(wish, STEP * (anchor ? 25 : 10));
    }
    velocity.y -= 28 * STEP;
    if (anchor) {
      radial.subVectors(position, anchor);
      const span = radial.length();
      radial.normalize();
      length = Math.max(2, length - 13 * STEP);
      const pull = MathUtils.clamp((span - length) * 95 + velocity.dot(radial) * 14, 0, 180);
      velocity.addScaledVector(radial, -pull * STEP);
    }
  }

  function integrate() {
    velocity.clampLength(0, 70);
    grounded = false;
    move('x', velocity.x * STEP);
    move('z', velocity.z * STEP);
    move('y', velocity.y * STEP);
    if (position.y <= radius.y) {
      position.y = radius.y;
      velocity.y = 0;
      grounded = true;
    }
    if (Math.abs(position.x) > 106) {
      position.x = Math.sign(position.x) * 106;
      velocity.x = 0;
    }
  }

  reset();
  return { position, previous, velocity, reset, attach, release, jump, step,
    get anchor() { return anchor; },
    get grounded() { return grounded; },
  };
}
