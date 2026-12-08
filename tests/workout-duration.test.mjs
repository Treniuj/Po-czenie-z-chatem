import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateWorkoutDurationSeconds } from '../lib/workout-duration.mjs';

const start = Date.parse('2026-12-08T10:00:00.000Z');

test('calculates elapsed workout duration when there are no pauses', () => {
  assert.equal(calculateWorkoutDurationSeconds(start, start + 3_600_000), 3600);
});

test('subtracts completed auto-pause periods from workout duration', () => {
  assert.equal(calculateWorkoutDurationSeconds(start, start + 3_600_000, { pausedDurationMs: 600_000 }), 3000);
});

test('subtracts the currently active pause as well as previous pauses', () => {
  assert.equal(calculateWorkoutDurationSeconds(start, start + 3_600_000, {
    pausedDurationMs: 300_000,
    autoPaused: true,
    pausedAt: new Date(start + 3_300_000).toISOString(),
  }), 3000);
});

test('never returns a negative duration', () => {
  assert.equal(calculateWorkoutDurationSeconds(start, start + 1_000, { pausedDurationMs: 5_000 }), 0);
});
