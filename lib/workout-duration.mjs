export function calculateWorkoutDurationSeconds(startedAt, finishedAt = Date.now(), sessionData = {}) {
  const start = new Date(startedAt).getTime();
  const finish = typeof finishedAt === 'number' ? finishedAt : new Date(finishedAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(finish)) return 0;

  const savedPauseMs = Math.max(0, Number(sessionData.pausedDurationMs) || 0);
  const pausedAt = Date.parse(sessionData.pausedAt || '');
  const hiddenAt = Number(sessionData.hiddenAt);
  // If the tab was closed/suspended for over 2h10m, the browser may not
  // have run the 10-minute pause timer. Reconstruct the pause start from
  // the persisted hidden timestamp so the long absence is never counted.
  const inferredPauseAt = !sessionData.autoPaused && Number.isFinite(hiddenAt) && hiddenAt > 0
    ? hiddenAt + 10 * 60 * 1000
    : NaN;
  const currentPauseStart = sessionData.autoPaused && Number.isFinite(pausedAt)
    ? pausedAt
    : Number.isFinite(inferredPauseAt) && finish >= inferredPauseAt
      ? inferredPauseAt
      : NaN;
  const currentPauseMs = Number.isFinite(currentPauseStart)
    ? Math.max(0, finish - currentPauseStart)
    : 0;

  return Math.max(0, Math.floor((finish - start - savedPauseMs - currentPauseMs) / 1000));
}
