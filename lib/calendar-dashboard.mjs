export function getCalendarSummary(rows, today) {
  const completed = rows.filter(row => row.status === 'completed');
  const planned = rows.filter(row => row.status === 'planned' && (row.planned_for || '') >= today);
  const missed = rows.filter(row => row.status === 'planned' && (row.planned_for || '') < today);
  const skipped = rows.filter(row => row.status === 'skipped');
  const durationSeconds = completed.reduce((total, row) => total + Math.max(0, Number(row.duration_seconds) || 0), 0);
  const total = completed.length + planned.length + missed.length + skipped.length;
  return {
    completed: completed.length,
    planned: planned.length,
    missed: missed.length,
    skipped: skipped.length,
    durationSeconds,
    completionRate: total ? Math.round(completed.length / total * 100) : 0,
  };
}

export function getNextPlannedWorkout(rows, today) {
  return rows
    .filter(row => row.status === 'planned' && row.planned_for && row.planned_for >= today)
    .sort((a, b) => a.planned_for.localeCompare(b.planned_for))[0] || null;
}

export function getCalendarWeekDays(dateString) {
  const selected = new Date(dateString + 'T12:00:00');
  const monday = new Date(selected);
  monday.setDate(selected.getDate() - ((selected.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    return day;
  });
}
