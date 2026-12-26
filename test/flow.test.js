import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { makeFlow } from '../src/flow.js';
import { makeFlight, STEP } from '../src/flight.js';

test('hold through multiple low passes and release with momentum', () => {
  const buildings = [];
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      buildings.push(new Box3().setFromCenterAndSize(new Vector3(side * 29, 24, -68 * i), new Vector3(22, 48, 48)));
    }
  }
  const flight = makeFlight(buildings, () => {});
  const flow = makeFlow(flight, buildings, () => {});
  flow.start();
  let peaks = 0;
  let lows = 0;
  for (let i = 0; i < 1200; i++) {
    const before = flight.velocity.y;
    flight.step(0, 0, 0, flow.update(STEP, 0, 0, 0));
    if (before > 0 && flight.velocity.y <= 0 && flight.position.y > 30) peaks++;
    if (before < 0 && flight.velocity.y >= 0 && flight.position.y < 6) lows++;
  }
  assert.ok(peaks >= 3 && lows >= 2);
  assert.ok(flight.position.z < -380);
  const speed = flight.velocity.clone();
  flow.release();
  assert.equal(flow.anchor, null);
  assert.deepEqual(flight.velocity, speed);
});
