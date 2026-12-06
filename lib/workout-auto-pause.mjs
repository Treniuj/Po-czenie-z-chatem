export const WORKOUT_AUTO_PAUSE_MS = 10 * 60 * 1000;

export function shouldAutoPause(hiddenAt, now = Date.now()) {
  const timestamp = Number(hiddenAt);
  return Number.isFinite(timestamp) && timestamp > 0 && now - timestamp >= WORKOUT_AUTO_PAUSE_MS;
}
