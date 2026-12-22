export const WORKOUT_SET_CONFLICT_TARGET = 'workout_id,plan_workout_exercise_id,set_number';

export function buildWorkoutSetMutation({
  workoutId,
  planWorkoutExerciseId,
  exerciseId,
  setNumber,
  rawValue,
  targetUnit = 'reps',
}) {
  const isUnlinked = planWorkoutExerciseId == null;
  const filters = {
    workout_id: workoutId,
    plan_workout_exercise_id: planWorkoutExerciseId ?? null,
    ...(isUnlinked ? { exercise_id: exerciseId } : {}),
    set_number: setNumber,
  };

  if (rawValue === '') {
    return { kind: 'delete', filters };
  }

  const parsed = Number(rawValue);
  const reps = Math.max(0, Math.min(1000, Number.isFinite(parsed) ? Math.trunc(parsed) : 0));

  const row = {
    ...filters,
    exercise_id: exerciseId,
    reps,
    value_unit: targetUnit || 'reps',
  };

  // NULL plan slots are valid for extra/legacy exercises. PostgreSQL's
  // ordinary unique index does not conflict on NULL, so these rows need
  // an explicit lookup + update/insert instead of an upsert conflict target.
  return isUnlinked
    ? { kind: 'upsert-unlinked', row, filters }
    : { kind: 'upsert', row, onConflict: WORKOUT_SET_CONFLICT_TARGET };
}
