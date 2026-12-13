function pairStartForIndex(index) {
  return Math.floor(index / 2) * 2;
}

export function getCircuitPairRounds(exercises, index) {
  if (!Array.isArray(exercises) || index < 0 || index >= exercises.length) return 1;
  const start = pairStartForIndex(index);
  return Math.max(1, ...exercises.slice(start, start + 2).map(item => Number(item?.sets) || 1));
}

function activePairIndexes(exercises, start, skippedIds) {
  const skipped = new Set(skippedIds || []);
  return exercises.slice(start, start + 2)
    .map((item, offset) => skipped.has(item.id) ? -1 : start + offset)
    .filter(index => index >= 0);
}

export function getCircuitNextStep(exercises, index, round, skippedIds = []) {
  if (!Array.isArray(exercises) || !exercises.length || index < 0 || index >= exercises.length) return null;
  const start = pairStartForIndex(index);
  const currentPair = activePairIndexes(exercises, start, skippedIds);
  if (!currentPair.length) return null;

  const position = currentPair.indexOf(index);
  if (position >= 0 && position < currentPair.length - 1) {
    return { index: currentPair[position + 1], round: Math.max(1, Number(round) || 1) };
  }

  const currentRound = Math.max(1, Number(round) || 1);
  if (currentRound < getCircuitPairRounds(exercises, index)) {
    return { index: currentPair[0], round: currentRound + 1 };
  }

  for (let nextStart = start + 2; nextStart < exercises.length; nextStart += 2) {
    const nextPair = activePairIndexes(exercises, nextStart, skippedIds);
    if (nextPair.length) return { index: nextPair[0], round: 1 };
  }
  return null;
}

export function getCircuitPreviousStep(exercises, index, round, skippedIds = []) {
  if (!Array.isArray(exercises) || !exercises.length || index < 0 || index >= exercises.length) return null;
  const start = pairStartForIndex(index);
  const currentPair = activePairIndexes(exercises, start, skippedIds);
  if (!currentPair.length) return null;

  const position = currentPair.indexOf(index);
  if (position > 0) {
    return { index: currentPair[position - 1], round: Math.max(1, Number(round) || 1) };
  }

  const currentRound = Math.max(1, Number(round) || 1);
  if (currentRound > 1) {
    return { index: currentPair[currentPair.length - 1], round: currentRound - 1 };
  }

  for (let previousStart = start - 2; previousStart >= 0; previousStart -= 2) {
    const previousPair = activePairIndexes(exercises, previousStart, skippedIds);
    if (previousPair.length) {
      const previousIndex = previousPair[previousPair.length - 1];
      return { index: previousIndex, round: getCircuitPairRounds(exercises, previousIndex) };
    }
  }
  return null;
}

export function isCircuitExerciseComplete(exercises, exercise, sets, skippedIds = []) {
  if ((skippedIds || []).includes(exercise.id)) return true;
  const index = exercises.findIndex(item => item.id === exercise.id);
  if (index < 0) return false;
  const rounds = getCircuitPairRounds(exercises, index);
  return Array.from({ length: rounds }, (_, i) => Number(sets[exercise.id + ':' + (i + 1)] || 0) > 0).every(Boolean);
}

export function getCircuitTotalSets(exercises, skippedIds = []) {
  if (!Array.isArray(exercises) || !exercises.length) return 0;
  let total = 0;
  for (let start = 0; start < exercises.length; start += 2) {
    const activeCount = activePairIndexes(exercises, start, skippedIds).length;
    total += activeCount * getCircuitPairRounds(exercises, start);
  }
  return total;
}
