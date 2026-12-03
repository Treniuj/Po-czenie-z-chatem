export function toLocalDateString(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function toLocalDateTimeWithOffset(date) {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absolute = Math.abs(offsetMinutes);
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0');
  const minutes = String(absolute % 60).padStart(2, '0');
  return `${toLocalDateString(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}${sign}${hours}:${minutes}`;
}

export function getCalendarMonthRange(year, monthIndex) {
  const start = new Date(year, monthIndex, 1, 0, 0, 0, 0);
  const end = new Date(year, monthIndex + 1, 1, 0, 0, 0, 0);
  return {
    startDate: toLocalDateString(start),
    endDate: toLocalDateString(end),
    startDateTime: toLocalDateTimeWithOffset(start),
    endDateTime: toLocalDateTimeWithOffset(end),
  };
}

export function getGoalPageRange(existingCount, pageSize) {
  const from = Math.max(0, Number(existingCount) || 0);
  const size = Math.max(1, Number(pageSize) || 1);
  return { from, to: from + size - 1 };
}

export function hasNextPage(rows, pageSize) {
  return Array.isArray(rows) && rows.length === pageSize;
}
