import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findAnchor } from '../src/city.js';
import { makeFlight, STEP } from '../src/flight.js';

test('a dive picks up speed and releasing on the upswing preserves launch momentum', () => {
  const flight = makeFlight(findAnchor, () => {});
  let lowest = flight.position.y;
  let fastest = 0;
  for (let i = 0; i < Math.round(2.1 / STEP); i++) {
    flight.step(0, 0, true);
    lowest = Math.min(lowest, flight.position.y);
    fastest = Math.max(fastest, flight.velocity.length());
  }
  assert.ok(lowest < 10, `lowest point was ${lowest} m`);
  assert.ok(fastest > 44, `peak speed was ${fastest} m/s`);
  assert.ok(flight.velocity.y > 22, 'player is rising at the release point');
  const launchHeight = flight.position.y;
  const launchVelocity = flight.velocity.clone();
  flight.release();
  assert.equal(flight.attached, false);
  assert.deepEqual(flight.velocity.toArray(), launchVelocity.toArray());
  for (let i = 0; i < Math.round(.75 / STEP); i++) flight.step(0, 0, false);
  assert.ok(flight.position.y > launchHeight + 8, 'player climbs after release');
});

test('long runs preserve distance when rebasing and multiple anchors can be chained', () => {
  let attaches = 0;
  const flight = makeFlight(findAnchor, cue => { if (cue === 'attach') attaches++; });
  for (let i = 0; i < 120 * 90; i++) {
    const depth = flight.origin - flight.position.z;
    flight.step(Math.sin(i * .008) * .7, .2, true);
    assert.ok(Math.abs(flight.origin - flight.position.z - depth) < 1);
    assert.ok(Math.abs(flight.position.x) <= 15.2);
    assert.ok(Number.isFinite(flight.position.y) && flight.position.y >= 3.3);
  }
  assert.ok(flight.origin >= 1024);
  assert.ok(attaches > 12);
});
