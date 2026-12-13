import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCircuitNextStep,
  getCircuitPreviousStep,
  getCircuitPairRounds,
  isCircuitExerciseComplete,
  getCircuitTotalSets,
} from '../lib/workout-circuit.mjs';

const exercises = [
  { id: 'a', sets: 2 },
  { id: 'b', sets: 2 },
  { id: 'c', sets: 2 },
  { id: 'd', sets: 2 },
  { id: 'e', sets: 2 },
];

test('circuit advances through a pair, repeats it, then moves to the next pair', () => {
  assert.deepEqual(getCircuitNextStep(exercises, 0, 1), { index: 1, round: 1 });
  assert.deepEqual(getCircuitNextStep(exercises, 1, 1), { index: 0, round: 2 });
  assert.deepEqual(getCircuitNextStep(exercises, 0, 2), { index: 1, round: 2 });
  assert.deepEqual(getCircuitNextStep(exercises, 1, 2), { index: 2, round: 1 });
  assert.deepEqual(getCircuitNextStep(exercises, 3, 2), { index: 4, round: 1 });
  assert.deepEqual(getCircuitNextStep(exercises, 4, 2), null);
});

test('previous navigation returns through the same circuit sequence', () => {
  assert.deepEqual(getCircuitPreviousStep(exercises, 0, 2), { index: 1, round: 1 });
  assert.deepEqual(getCircuitPreviousStep(exercises, 1, 2), { index: 0, round: 2 });
  assert.deepEqual(getCircuitPreviousStep(exercises, 2, 1), { index: 1, round: 2 });
  assert.deepEqual(getCircuitPreviousStep(exercises, 0, 1), null);
});

test('odd final exercise is handled as a one-exercise circuit', () => {
  assert.equal(getCircuitPairRounds(exercises, 4), 2);
  assert.deepEqual(getCircuitNextStep(exercises, 4, 1), { index: 4, round: 2 });
  assert.deepEqual(getCircuitNextStep(exercises, 4, 2), null);
});

test('skipped exercise is removed from the pair navigation', () => {
  assert.deepEqual(getCircuitNextStep(exercises, 0, 1, ['b']), { index: 0, round: 2 });
  assert.deepEqual(getCircuitNextStep(exercises, 0, 2, ['b']), { index: 2, round: 1 });
  assert.deepEqual(getCircuitPreviousStep(exercises, 2, 1, ['b']), { index: 0, round: 2 });
});

test('a pair uses the larger set count as its number of rounds', () => {
  const uneven = [{ id: 'a', sets: 2 }, { id: 'b', sets: 3 }];
  assert.equal(getCircuitPairRounds(uneven, 0), 3);
  assert.equal(isCircuitExerciseComplete(uneven, uneven[0], { 'a:1': 8, 'a:2': 8, 'a:3': 8 }), true);
  assert.equal(isCircuitExerciseComplete(uneven, uneven[0], { 'a:1': 8, 'a:2': 8 }), false);
});

test('circuit progress counts rounds for each non-skipped exercise', () => {
  assert.equal(getCircuitTotalSets(exercises, []), 10);
  assert.equal(getCircuitTotalSets(exercises, ['b']), 8);
  assert.equal(isCircuitExerciseComplete(exercises, exercises[0], { 'a:1': 5, 'a:2': 5 }), true);
  assert.equal(isCircuitExerciseComplete(exercises, exercises[1], {}, ['b']), true);
});
