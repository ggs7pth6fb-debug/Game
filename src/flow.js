import { MathUtils, Vector3 } from 'three';
import { trace } from './flight.js';

// A low pass leads into a free flight. The next line catches the descent.
export function makeFlow(flight, buildings, cue) {
  const forward = new Vector3();
  const side = new Vector3();
  const line = new Vector3();
  const point = new Vector3();
  const { velocity, position } = flight;
  let hand = 1;
  let held = false;
  let airborne = false;
  let anchor = null;
  let elapsed = 0;
  let entrySpeed = 0;
  let entryHeight = 0;
  let duration = 0;

  function catchLine() {
    // Search near the next low point, alternating sides along the avenue.
    for (const sign of [hand, -hand]) {
      for (const lead of [30, 19, 40, 10]) {
        point.copy(position).addScaledVector(forward, lead).addScaledVector(side, 21 * sign);
        point.y = Math.max(38, position.y + 12);
        line.subVectors(point, position).normalize();
        const distance = trace(buildings, position, line, 95);
        if (distance >= 95 || distance < 3) continue;
        anchor = position.clone().addScaledVector(line, distance);
        if (anchor.y < position.y + 5) continue;
        hand = -sign;
        elapsed = 0;
        entryHeight = position.y;
        entrySpeed = velocity.y;
        duration = MathUtils.clamp((entryHeight - 4) / 24, .48, 1.1);
        cue('attach');
        return true;
      }
    }
    anchor = null;
    return false;
  }

  function release() {
    if (anchor) cue('release');
    held = false;
    anchor = null;
    airborne = false;
  }

  function update(dt, yaw, steer, drive) {
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    side.set(-forward.z, 0, forward.x);
    if (!anchor && (!airborne || velocity.y < -25)) {
      if (!catchLine()) return false;
      airborne = true;
    }
    const speed = 39 + drive * 8 + (anchor ? 7 : 0);
    const lateral = steer * 14;
    const center = Math.abs(position.x) < 18 ? MathUtils.clamp(position.x * .8, -10, 10) : 0;
    velocity.x = MathUtils.damp(velocity.x, forward.x * speed + side.x * lateral - center * Math.abs(forward.z), 4, dt);
    velocity.z = MathUtils.damp(velocity.z, forward.z * speed + side.z * lateral, 4, dt);
    if (!anchor) {
      velocity.y -= 37 * dt;
      return true;
    }
    elapsed += dt;
    if (elapsed < duration) {
      // Hermite descent matches the incoming vertical speed and levels out above traffic.
      const t = elapsed / duration;
      const low = Math.min(4.8, entryHeight + 2.5);
      const height = MathUtils.lerp(entryHeight, low, t * t * (3 - 2 * t))
        + entrySpeed * duration * t * (1 - t) ** 2;
      velocity.y = (Math.max(low, height) - position.y) / dt;
      if (entryHeight < low) velocity.y = (height - position.y) / dt;
    } else {
      const t = Math.min(1, (elapsed - duration) / .72);
      velocity.y = 34 * Math.sin(t * Math.PI / 2);
      if (t === 1) {
        anchor = null;
        cue('release');
      }
    }
    return true;
  }

  return {
    start() { held = true; },
    release,
    update,
    get held() { return held; },
    get anchor() { return anchor; },
    get hand() { return -hand; },
  };
}
