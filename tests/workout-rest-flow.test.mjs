import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getExerciseRestSeconds,
  getWorkoutNextStep,
  shouldRestAfterWorkoutStep,
} from '../lib/workout-rest-flow.mjs';

test('rest duration uses the midpoint of the exercise range', () => {
  assert.equal(getExerciseRestSeconds({ rest_min_seconds: 120, rest_max_seconds: 180 }), 150);
});

test('rest duration uses the available exercise value without inventing a fallback', () => {
  assert.equal(getExerciseRestSeconds({ rest_min_seconds: 90 }), 90);
  assert.equal(getExerciseRestSeconds({ exercise: { rest_seconds: 45 } }), 45);
  assert.equal(getExerciseRestSeconds({}), 0);
});

test('standard mode advances through sets before moving to the next exercise', () => {
  const exercises = [{ id: 'a', sets: 3 }, { id: 'b', sets: 2 }];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1 }), { index: 0, round: 2 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 3 }), { index: 1, round: 1 });
  assert.equal(getWorkoutNextStep({ mode: 'standard', exercises, index: 1, setNumber: 2 }), null);
});

test('standard mode skips skipped exercises', () => {
  const exercises = [{ id: 'a', sets: 1 }, { id: 'b', sets: 1 }, { id: 'c', sets: 1 }];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1, skippedIds: ['b'] }), { index: 2, round: 1 });
});

test('a skipped leg exercise is not treated as an active pair partner', () => {
  const exercises = [
    { id: 'a', sets: 2 },
    { id: 'b', sets: 2, progression_category: 'nogi' },
    { id: 'c', sets: 1 },
  ];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 2, skippedIds: ['b'] }), { index: 2, round: 1 });
});

test('standard mode preserves alternating leg-pair rounds', () => {
  const exercises = [
    { id: 'a', sets: 2, progression_category: 'nogi' },
    { id: 'b', sets: 2, progression_category: 'nogi' },
    { id: 'c', sets: 2 },
  ];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1, round: 1 }), { index: 1, round: 1 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 1, setNumber: 1, round: 1 }), { index: 0, round: 2 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 1, setNumber: 2, round: 2 }), { index: 2, round: 1 });
});

test('circuit mode moves to the second exercise without a rest, then signals a rest', () => {
  const exercises = [{ id: 'a', sets: 2 }, { id: 'b', sets: 2 }, { id: 'c', sets: 1 }];
  assert.deepEqual(getWorkoutNextStep({ mode: 'circuit', exercises, index: 0, setNumber: 1, round: 1 }), { index: 1, round: 1 });
  assert.equal(shouldRestAfterWorkoutStep({ mode: 'circuit', exercises, index: 0 }), false);
  assert.deepEqual(getWorkoutNextStep({ mode: 'circuit', exercises, index: 1, setNumber: 1, round: 1 }), { index: 0, round: 2 });
  assert.equal(shouldRestAfterWorkoutStep({ mode: 'circuit', exercises, index: 1 }), true);
});

test('circuit mode skips a skipped partner and rests after the remaining exercise', () => {
  const exercises = [{ id: 'a', sets: 2 }, { id: 'b', sets: 2 }];
  assert.deepEqual(getWorkoutNextStep({ mode: 'circuit', exercises, index: 0, setNumber: 1, round: 1, skippedIds: ['b'] }), { index: 0, round: 2 });
  assert.equal(shouldRestAfterWorkoutStep({ mode: 'circuit', exercises, index: 0, skippedIds: ['b'] }), true);
});


test('leg pairs respect different set counts without repeating a finished exercise', () => {
  const exercises = [
    { id: 'main-leg', sets: 2, progression_category: 'nogi' },
    { id: 'accessory-leg', sets: 1, progression_category: 'nogi' },
    { id: 'abs', sets: 2, progression_category: 'brzuch' },
  ];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1, round: 1 }), { index: 1, round: 1 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 1, setNumber: 1, round: 1 }), { index: 0, round: 2 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 2, round: 2 }), { index: 2, round: 1 });
});

test('a longer second leg exercise continues alone after the first one finishes', () => {
  const exercises = [
    { id: 'main-leg', sets: 1, progression_category: 'nogi' },
    { id: 'accessory-leg', sets: 2, progression_category: 'nogi' },
    { id: 'abs', sets: 2, progression_category: 'brzuch' },
  ];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1, round: 1 }), { index: 1, round: 1 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 1, setNumber: 1, round: 1 }), { index: 1, round: 2 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 1, setNumber: 2, round: 2 }), { index: 2, round: 1 });
});

test('a single leg exercise completes its own sets before the next category', () => {
  const exercises = [
    { id: 'legs', sets: 2, progression_category: 'nogi' },
    { id: 'abs', sets: 2, progression_category: 'brzuch' },
  ];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1, round: 1 }), { index: 0, round: 2 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 2, round: 2 }), { index: 1, round: 1 });
});

test('a normal exercise before a leg pair finishes its own sets before the pair starts', () => {
  const exercises = [
    { id: 'pull', sets: 2 },
    { id: 'left-leg', sets: 2, progression_category: 'nogi' },
    { id: 'right-leg', sets: 2, progression_category: 'nogi' },
  ];
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 1, round: 1 }), { index: 0, round: 2 });
  assert.deepEqual(getWorkoutNextStep({ mode: 'standard', exercises, index: 0, setNumber: 2, round: 1 }), { index: 1, round: 1 });
});
