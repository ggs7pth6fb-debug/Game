import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Vector3 } from 'three';
import { aim, trace, makeFlight } from '../src/flight.js';

const wall = new Box3(new Vector3(-8, 0, -30), new Vector3(8, 42, -15));
const forward = new Vector3(0, 0, -1);
const player = () => makeFlight([wall], () => {});

test('walk, run, stop, jump and land without crossing a wall', () => {
  const f = player();
  f.step(0, .4, 0);
  assert.equal(f.velocity.z, -1.6);
  f.step(0, 1, 0);
  assert.equal(f.velocity.z, -10);
  f.step(0, 0, 0);
  assert.equal(f.velocity.length(), 0);
  f.jump();
  f.step(0, 1, 0);
  assert.ok(f.position.y > 1.05);
  for (let i = 0; i < 300; i++) f.step(0, 1, 0);
  assert.ok(f.grounded);
  assert.equal(f.position.z, -14.52);
  f.step(0, 1, -Math.PI / 2);
  assert.ok(f.position.x > 0);
});

test('nearest surface, camera clearance, miss, range and release', () => {
  const f = player();
  const start = new Vector3(0, 10, -8);
  assert.equal(trace([wall], start, forward, 10, .25), 6.75);
  assert.equal(aim([], start, forward, f.position), null);
  assert.equal(aim([wall], start, forward, new Vector3(0, 10, 100)), null);
  const point = aim([wall], start, forward, f.position);
  assert.equal(point.z, -15);
  f.attach(point);
  for (let i = 0; i < 30; i++) f.step(0, 1, i / 20);
  assert.deepEqual(f.anchor, point);
  const velocity = f.velocity.clone();
  f.release();
  assert.deepEqual(f.velocity, velocity);
  assert.ok(velocity.length() > 0);
  assert.equal(f.anchor, null);
});
