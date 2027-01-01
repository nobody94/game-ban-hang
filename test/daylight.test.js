import test from 'node:test';
import assert from 'node:assert/strict';
import { lightAt } from '../src/daylight.js';

test('sáng và trưa không bật đèn phố, cuối ngày thì tối hẳn', () => {
  assert.equal(lightAt(0).night, 0);
  assert.equal(lightAt(0.5).night, 0);
  assert.equal(lightAt(1).night, 1);
  assert.ok(lightAt(1).power < lightAt(0.36).power);
  assert.ok(lightAt(1).lamp > lightAt(0.36).lamp);
});

test('ánh sáng chuyển dần và không vượt ngoài một ngày', () => {
  assert.deepEqual(lightAt(-1), lightAt(0));
  assert.deepEqual(lightAt(2), lightAt(1));
  for (let t = 0.01; t <= 1; t += 0.01) {
    assert.ok(Math.abs(lightAt(t).power - lightAt(t - 0.01).power) < 0.06);
  }
});
