import { getCircuitNextStep } from './workout-circuit.mjs';

export function getExerciseRestSeconds(row) {
  const minimum = row?.rest_min_seconds == null ? Number.NaN : Number(row.rest_min_seconds);
  const maximum = row?.rest_max_seconds == null ? Number.NaN : Number(row.rest_max_seconds);
  if (Number.isFinite(minimum) && Number.isFinite(maximum) && minimum >= 0 && maximum >= 0) {
    return Math.round((minimum + maximum) / 2);
  }
  if (Number.isFinite(minimum) && minimum >= 0) return Math.round(minimum);
  if (Number.isFinite(maximum) && maximum >= 0) return Math.round(maximum);
  const exerciseRest = row?.exercise?.rest_seconds == null ? Number.NaN : Number(row.exercise.rest_seconds);
  return Number.isFinite(exerciseRest) && exerciseRest >= 0 ? Math.round(exerciseRest) : 0;
}

export function getWorkoutNextStep({ mode, exercises, index, setNumber, round = 1, skippedIds = [] }) {
  if (!Array.isArray(exercises) || index < 0 || index >= exercises.length) return null;
  if (mode === 'circuit') return getCircuitNextStep(exercises, index, round, skippedIds);

  const skipped = new Set(skippedIds);
  const current = exercises[index];
  const previousIsLeg = exercises[index - 1]?.progression_category === 'nogi';
  const nextIsLeg = exercises[index + 1]?.progression_category === 'nogi';
  const isLegPair = current?.progression_category === 'nogi' && (previousIsLeg || nextIsLeg);

  if (!isLegPair) {
    if (Number(setNumber) < Math.max(1, Number(current?.sets) || 1)) {
      return { index, round: Number(setNumber) + 1 };
    }
    for (let nextIndex = index + 1; nextIndex < exercises.length; nextIndex += 1) {
      if (!skipped.has(exercises[nextIndex].id)) return { index: nextIndex, round: 1 };
    }
    return null;
  }

  const pairStart = previousIsLeg ? index - 1 : index;
  const pairIndexes = exercises.slice(pairStart, pairStart + 2)
    .map((item, offset) => item?.progression_category === 'nogi' && !skipped.has(item.id) ? pairStart + offset : -1)
    .filter(itemIndex => itemIndex >= 0);
  if (!pairIndexes.length) return null;

  const position = pairIndexes.indexOf(index);
  if (position < 0) return null;

  const currentRound = Math.max(1, Number(round) || Number(setNumber) || 1);
  const nextInRound = pairIndexes.find(itemIndex =>
    itemIndex > index && Math.max(1, Number(exercises[itemIndex]?.sets) || 1) >= currentRound
  );
  if (nextInRound != null) return { index: nextInRound, round: currentRound };

  const nextRound = currentRound + 1;
  const nextRemaining = pairIndexes.find(itemIndex =>
    Math.max(1, Number(exercises[itemIndex]?.sets) || 1) >= nextRound
  );
  if (nextRemaining != null) return { index: nextRemaining, round: nextRound };

  for (let nextIndex = pairStart + 2; nextIndex < exercises.length; nextIndex += 1) {
    if (!skipped.has(exercises[nextIndex].id)) return { index: nextIndex, round: 1 };
  }
  return null;
}

export function shouldRestAfterWorkoutStep({ mode, exercises, index, skippedIds = [] }) {
  if (mode !== 'circuit') return true;
  const pairStart = Math.floor(index / 2) * 2;
  const skipped = new Set(skippedIds);
  const activeIndexes = exercises.slice(pairStart, pairStart + 2)
    .map((item, offset) => skipped.has(item.id) ? -1 : pairStart + offset)
    .filter(itemIndex => itemIndex >= 0);
  return activeIndexes.indexOf(index) === activeIndexes.length - 1;
}
