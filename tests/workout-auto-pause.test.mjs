import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKOUT_AUTO_PAUSE_MS, shouldAutoPause } from '../lib/workout-auto-pause.mjs';

test('does not pause before 10 minutes have elapsed', () => {
  const hiddenAt = 1_000_000;
  assert.equal(shouldAutoPause(hiddenAt, hiddenAt + WORKOUT_AUTO_PAUSE_MS - 1), false);
});

test('pauses exactly after 10 minutes', () => {
  const hiddenAt = 1_000_000;
  assert.equal(shouldAutoPause(hiddenAt, hiddenAt + WORKOUT_AUTO_PAUSE_MS), true);
});

test('does not pause when the hidden timestamp is missing or invalid', () => {
  assert.equal(shouldAutoPause(null, 2_000_000), false);
  assert.equal(shouldAutoPause('not-a-time', 2_000_000), false);
});
