import { MathUtils, Vector3 } from 'three';

export const STEP = 1 / 120;
const { clamp } = MathUtils;
const STREET_LIMIT = 15.2;
const FLOOR = 3.3;

export function makeFlight(findAnchor, onSound) {
  const position = new Vector3();
  const previous = new Vector3();
  const velocity = new Vector3();
  const radial = new Vector3();
  const tangent = new Vector3();
  const localAnchor = new Vector3();
  let origin = 0;
  let tether = null;
  let length = 0;
  let side = -1;

  function reset() {
    origin = 0;
    side = -1;
    tether = null;
    position.set(0, 31, -8);
    previous.copy(position);
    velocity.set(0, -6, -29);
  }

  function attach(steer) {
    const depth = origin - position.z;
    side = Math.abs(steer) > .22 ? Math.sign(steer) : -side;
    tether = findAnchor(depth, position.y, -velocity.z, side);
    localAnchor.set(tether.x, tether.y, origin - tether.depth);
    length = position.distanceTo(localAnchor);
    onSound('attach');
  }

  function release() {
    if (!tether) return;
    tether = null;
    onSound('release');
  }

  function step(steer, drive, held) {
    previous.copy(position);
    if (held && !tether) attach(steer);
    const speed = -velocity.z;
    velocity.x += (steer * 25 - velocity.x * (tether ? .85 : 1.5)) * STEP;
    velocity.y -= 30 * STEP;
    velocity.z -= (clamp((32 - speed) * 1.1, -8, 26) + drive * 11) * STEP;
    velocity.clampLength(0, 77);
    position.addScaledVector(velocity, STEP);

    if (tether) {
      // Reel toward a rope length that clears the road. A slack line exerts no force.
      length = Math.max(tether.y - 5, length - 14 * STEP);
      radial.copy(position).sub(localAnchor);
      const span = radial.length();
      if (span > length) {
        radial.multiplyScalar(1 / span);
        position.addScaledVector(radial, length - span);
        const outward = velocity.dot(radial);
        if (outward > 0) velocity.addScaledVector(radial, -outward);
        tangent.set(0, 0, -1).addScaledVector(radial, radial.z);
        velocity.addScaledVector(tangent, 16 * STEP);
      }
      if (origin - position.z > tether.depth + 23 && (velocity.y < 11 || velocity.z > -12)) {
        attach(steer);
      }
    }

    if (Math.abs(position.x) > STREET_LIMIT) {
      position.x = clamp(position.x, -STREET_LIMIT, STREET_LIMIT);
      if (position.x * velocity.x > 0) velocity.x *= -.28;
    }
    if (position.y < FLOOR) {
      position.y = FLOOR;
      if (velocity.y < 0) {
        velocity.y = clamp(-velocity.y * .45, 8, 16);
        onSound('skim');
      }
    }

    // Rebase coordinates to retain GPU precision on long runs.
    if (position.z < -512) {
      position.z += 512;
      previous.z += 512;
      localAnchor.z += 512;
      origin += 512;
      return 512;
    }
    return 0;
  }

  reset();
  return {
    position, previous, velocity, localAnchor, reset, release, step,
    get attached() { return tether !== null; },
    get origin() { return origin; },
  };
}
