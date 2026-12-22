import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkoutSetMutation, WORKOUT_SET_CONFLICT_TARGET } from '../lib/workout-set-persistence.mjs';

const base = {
  workoutId: 'workout-1',
  planWorkoutExerciseId: 'slot-2',
  exerciseId: 'exercise-3',
  setNumber: 2,
  targetUnit: 'reps',
};

test('clearing a set creates a delete for only that workout slot and set', () => {
  assert.deepEqual(buildWorkoutSetMutation({ ...base, rawValue: '' }), {
    kind: 'delete',
    filters: {
      workout_id: 'workout-1',
      plan_workout_exercise_id: 'slot-2',
      set_number: 2,
    },
  });
});

test('saving a value creates an upsert with the unique slot conflict target', () => {
  assert.deepEqual(buildWorkoutSetMutation({ ...base, rawValue: '12' }), {
    kind: 'upsert',
    row: {
      workout_id: 'workout-1',
      plan_workout_exercise_id: 'slot-2',
      set_number: 2,
      exercise_id: 'exercise-3',
      reps: 12,
      value_unit: 'reps',
    },
    onConflict: WORKOUT_SET_CONFLICT_TARGET,
  });
});

test('set values are stored as whole numbers within the database range', () => {
  assert.equal(buildWorkoutSetMutation({ ...base, rawValue: '12.8' }).row.reps, 12);
  assert.equal(buildWorkoutSetMutation({ ...base, rawValue: '1200' }).row.reps, 1000);
  assert.equal(buildWorkoutSetMutation({ ...base, rawValue: '-4' }).row.reps, 0);
});

test('time-based exercises keep their unit', () => {
  assert.equal(buildWorkoutSetMutation({ ...base, rawValue: '45', targetUnit: 'seconds' }).row.value_unit, 'seconds');
});

test('unlinked extra exercises update by workout, exercise and set without a NULL conflict target', () => {
  const mutation = buildWorkoutSetMutation({
    ...base,
    planWorkoutExerciseId: null,
    exerciseId: 'extra-exercise',
    rawValue: '8',
  });
  assert.equal(mutation.kind, 'upsert-unlinked');
  assert.deepEqual(mutation.filters, {
    workout_id: 'workout-1',
    plan_workout_exercise_id: null,
    exercise_id: 'extra-exercise',
    set_number: 2,
  });
  assert.deepEqual(mutation.row, {
    workout_id: 'workout-1',
    plan_workout_exercise_id: null,
    exercise_id: 'extra-exercise',
    set_number: 2,
    reps: 8,
    value_unit: 'reps',
  });
  assert.equal('onConflict' in mutation, false);
});

test('deleting an unlinked exercise set scopes to its exercise too', () => {
  const mutation = buildWorkoutSetMutation({
    ...base,
    planWorkoutExerciseId: null,
    exerciseId: 'extra-exercise',
    rawValue: '',
  });
  assert.equal(mutation.kind, 'delete');
  assert.deepEqual(mutation.filters, {
    workout_id: 'workout-1',
    plan_workout_exercise_id: null,
    exercise_id: 'extra-exercise',
    set_number: 2,
  });
});
