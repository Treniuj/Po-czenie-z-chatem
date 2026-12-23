import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE_EXERCISE_ORDER, sortCoreExercises, getCoreExerciseNumber } from '../lib/core-exercise-order.mjs';

test('core exercises use the exact agreed nine-step order', () => {
  const shuffled = [...CORE_EXERCISE_ORDER].reverse().map(id => ({ id }));
  assert.deepEqual(sortCoreExercises(shuffled).map(item => item.id), CORE_EXERCISE_ORDER);
  assert.equal(CORE_EXERCISE_ORDER.length, 9);
  assert.deepEqual(CORE_EXERCISE_ORDER.map(getCoreExerciseNumber), [1,2,3,4,5,6,7,8,9]);
});

test('unknown exercises stay after the ordered core progression', () => {
  const items = [{ id: 'other-a' }, { id: CORE_EXERCISE_ORDER[1] }, { id: 'other-b' }, { id: CORE_EXERCISE_ORDER[0] }];
  assert.deepEqual(sortCoreExercises(items).map(item => item.id), [CORE_EXERCISE_ORDER[0], CORE_EXERCISE_ORDER[1], 'other-a', 'other-b']);
  assert.equal(getCoreExerciseNumber('other-a'), null);
});
