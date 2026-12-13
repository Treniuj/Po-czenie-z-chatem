export function getRestTimerRemaining(endsAt, now = Date.now()) {
  const end = Number(endsAt);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export function pauseRestTimer(endsAt, now = Date.now()) {
  return { remainingSeconds: getRestTimerRemaining(endsAt, now), endsAt: null, running: false, reset: false };
}

export function resumeRestTimer(remainingSeconds, now = Date.now()) {
  const remaining = Math.max(0, Math.ceil(Number(remainingSeconds) || 0));
  return remaining > 0
    ? { remainingSeconds: remaining, endsAt: now + remaining * 1000, running: true, reset: false }
    : { remainingSeconds: 0, endsAt: null, running: false, reset: false };
}

export function resetRestTimer(durationSeconds) {
  const duration = Math.max(0, Math.round(Number(durationSeconds) || 0));
  return { remainingSeconds: duration, endsAt: null, running: false, reset: true };
}

export function updateRestTimerAfterReset(timerState, durationSeconds) {
  if (!timerState?.reset) return timerState;
  return resetRestTimer(durationSeconds);
}
