export function calculateWorkoutDurationSeconds(startedAt, finishedAt = Date.now(), sessionData = {}) {
  const start = new Date(startedAt).getTime();
  const finish = typeof finishedAt === 'number' ? finishedAt : new Date(finishedAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(finish)) return 0;

  const savedPauseMs = Math.max(0, Number(sessionData.pausedDurationMs) || 0);
  const pausedAt = Date.parse(sessionData.pausedAt || '');
  const currentPauseMs = sessionData.autoPaused && Number.isFinite(pausedAt)
    ? Math.max(0, finish - pausedAt)
    : 0;

  return Math.max(0, Math.floor((finish - start - savedPauseMs - currentPauseMs) / 1000));
}
