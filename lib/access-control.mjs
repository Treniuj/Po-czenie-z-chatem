export function effectiveAccessRows(accessRows = []) {
  const rows = Array.isArray(accessRows) ? accessRows : [];
  const overrides = rows.filter(row => row.source === 'admin_override');
  return overrides.length ? overrides : rows.filter(row => row.source !== 'admin_override');
}

export function hasActiveAccess(accessRows, now = Date.now()) {
  return effectiveAccessRows(accessRows).some((row) => {
    const startsAt = new Date(row.starts_at).getTime();
    const endsAt = new Date(row.ends_at).getTime();
    return Number.isFinite(startsAt) && Number.isFinite(endsAt) && startsAt <= now && endsAt > now;
  });
}

export function canAccessPlatform({ isAdmin = false, accessRows = [], now = Date.now() } = {}) {
  return Boolean(isAdmin) || hasActiveAccess(accessRows, now);
}
