import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRestTimerRemaining,
  pauseRestTimer,
  resumeRestTimer,
  resetRestTimer,
  updateRestTimerAfterReset,
} from '../lib/workout-rest-timer.mjs';

test('timer calculates remaining seconds from its end timestamp', () => {
  assert.equal(getRestTimerRemaining(10_000, 7_500), 3);
  assert.equal(getRestTimerRemaining(7_000, 7_500), 0);
});

test('pause preserves the remaining time', () => {
  assert.deepEqual(pauseRestTimer(20_000, 15_500), {
    remainingSeconds: 5, endsAt: null, running: false, reset: false,
  });
});

test('resume starts a new countdown from the preserved remaining time', () => {
  assert.deepEqual(resumeRestTimer(12, 5_000), {
    remainingSeconds: 12, endsAt: 17_000, running: true, reset: false,
  });
});

test('reset stops the timer and restores its configured duration', () => {
  assert.deepEqual(resetRestTimer(150), {
    remainingSeconds: 150, endsAt: null, running: false, reset: true,
  });
});

test('duration can be edited only after reset', () => {
  assert.deepEqual(updateRestTimerAfterReset({ reset: true }, 90), resetRestTimer(90));
  const paused = { remainingSeconds: 20, reset: false };
  assert.equal(updateRestTimerAfterReset(paused, 90), paused);
});
