export const WORKOUT_SET_CONFLICT_TARGET = 'workout_id,plan_workout_exercise_id,set_number';

export function buildWorkoutSetMutation({
  workoutId,
  planWorkoutExerciseId,
  exerciseId,
  setNumber,
  rawValue,
  targetUnit = 'reps',
}) {
  const filters = {
    workout_id: workoutId,
    plan_workout_exercise_id: planWorkoutExerciseId,
    set_number: setNumber,
  };

  if (rawValue === '') {
    return { kind: 'delete', filters };
  }

  const parsed = Number(rawValue);
  const reps = Math.max(0, Math.min(1000, Number.isFinite(parsed) ? Math.trunc(parsed) : 0));

  return {
    kind: 'upsert',
    row: {
      ...filters,
      exercise_id: exerciseId,
      reps,
      value_unit: targetUnit || 'reps',
    },
    onConflict: WORKOUT_SET_CONFLICT_TARGET,
  };
}
