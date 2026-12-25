export const TRAINING_JOURNEYS = {
  pullup: {
    title: 'Podciąganie',
    goal: 10,
    goalLabel: '5–10 podciągnięć',
    ids: ['dc635b2c-3def-4728-bdc4-42061d5c6544','8df7f261-d5ad-44f8-ab70-39bb4675b59d','da80ce1a-c212-4e85-ace5-5b5c85cb1d75','cbd9a559-dc87-4acc-aec0-fb04b8839043','f561c802-aaa7-40e4-b2db-4099b23a8298','3405570e-2471-417b-8889-10b3b57ed22b','9437fa1f-11b0-4253-893e-adbe6024b032'],
    finalId: '9437fa1f-11b0-4253-893e-adbe6024b032',
  },
  pushup: {
    title: 'Pompki',
    goal: 15,
    goalLabel: '10–15 pompek',
    ids: ['12f63cfa-e18b-40fe-b35e-d5e98de219dc','4dea66a6-70dc-4119-8ccc-e2a191149010','5d68787b-b6a9-48c2-843a-c4212cc14713','69d2ad9d-5e24-40ba-907b-7f62111c4241','ad732a92-eec2-4bc5-8694-0d3f64a46597','770e593c-5f6b-4877-83ab-4193e9ece9bc','ce00e7c3-f849-4edc-a408-a8ba61cb99af'],
    finalId: 'ce00e7c3-f849-4edc-a408-a8ba61cb99af',
  },
};

export function buildTrainingJourney(kind, workoutSets, exercises, selectedExerciseId) {
  const config = TRAINING_JOURNEYS[kind];
  if (!config) return null;
  const exerciseById = new Map((exercises || []).map(item => [item.id, item]));
  const bestById = new Map();
  (workoutSets || []).forEach(item => {
    if (!config.ids.includes(item.exercise_id)) return;
    const value = Number(item.reps);
    const unit = item.value_unit || item.exercise?.target_unit || exerciseById.get(item.exercise_id)?.target_unit || 'reps';
    if (!Number.isFinite(value) || value <= 0) return;
    const previous = bestById.get(item.exercise_id) || 0;
    bestById.set(item.exercise_id, Math.max(previous, value));
  });

  const selectedIndex = config.ids.indexOf(selectedExerciseId);
  const recordedIndices = config.ids.map((id, index) => bestById.has(id) ? index : -1).filter(index => index >= 0);
  // Jawny wybór użytkownika ma pierwszeństwo przed automatycznym wykrywaniem najdalszego zapisu.
  const stageIndex = selectedIndex >= 0 ? selectedIndex : Math.max(recordedIndices.length ? Math.max(...recordedIndices) : -1, 0);
  const stageId = config.ids[stageIndex];
  const exercise = exerciseById.get(stageId) || (workoutSets || []).find(item => item.exercise_id === stageId)?.exercise || null;
  const best = bestById.get(stageId) || 0;
  const isFinal = stageId === config.finalId;
  const stageTarget = isFinal ? config.goal : Number(exercise?.reps_max) || 0;
  const hasRecord = best > 0;
  const stageComplete = hasRecord && stageTarget > 0 && best >= stageTarget;
  const nextStageId = stageComplete && !isFinal ? config.ids[stageIndex + 1] : null;
  const nextExercise = nextStageId ? exerciseById.get(nextStageId) : null;
  const percent = hasRecord && stageTarget > 0 ? Math.min(100, Math.round(best / stageTarget * 100)) : 0;

  return {
    ...config,
    stageIndex,
    stageName: exercise?.name || (kind === 'pullup' ? 'Wariant podciągania' : 'Wariant pompki'),
    stageTarget,
    best,
    hasRecord,
    stageComplete,
    isFinal,
    nextStageName: nextExercise?.name || (nextStageId ? 'Kolejny wariant' : null),
    percent,
    finalBest: bestById.get(config.finalId) || 0,
    finalHasRecord: bestById.has(config.finalId),
  };
}
