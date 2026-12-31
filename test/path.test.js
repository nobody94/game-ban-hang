import test from 'node:test';
import assert from 'node:assert/strict';
import { clear, findPath } from '../src/path.js';

const floor = { x0: -5, x1: 5, z0: -5, z1: 5 };
const walkable = (from, route, boxes) => route.every((p, i) => clear(i ? route[i - 1] : from, p, boxes, 0));

test('đường trống thì đi thẳng', () => {
  assert.deepEqual(findPath([-3, 0], [3, 0], [], floor), [[3, 0]]);
});

test('có quầy chắn thì đi vòng, không xuyên qua', () => {
  const counter = [{ x0: -0.5, x1: 0.5, z0: -2, z1: 2 }];
  const route = findPath([-3, 0], [3, 0], counter, floor);
  assert.ok(route.length > 1);
  assert.deepEqual(route.at(-1), [3, 0]);
  assert.ok(walkable([-3, 0], route, counter));
});

test('chỗ đứng sát quầy vẫn tới được', () => {
  const counter = [{ x0: -1, x1: 1, z0: -0.5, z1: 0.5 }];
  const route = findPath([0, -2], [0, 0.6], counter, floor);
  assert.deepEqual(route.at(-1), [0, 0.6]);
  assert.ok(walkable([0, -2], route, counter));
});
