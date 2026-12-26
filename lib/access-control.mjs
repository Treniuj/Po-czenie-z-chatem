export function effectiveAccessRows(accessRows = []) {
  const rows = Array.isArray(accessRows) ? accessRows : [];
  const overrides = rows.filter(row => row.source === 'admin_override');
  if (overrides.length) return overrides;

  // Older revocation flows wrote a separate "revoked" period and left the
  // original Ecomfly row intact. Only periods that start after that marker
  // may restore access.
  const revocationTimes = rows
    .filter(row => row.source === 'revoked')
    .map(row => new Date(row.ends_at).getTime())
    .filter(Number.isFinite);
  if (revocationTimes.length) {
    const latestRevocation = Math.max(...revocationTimes);
    return rows.filter(row =>
      row.source !== 'revoked' &&
      row.source !== 'admin_override' &&
      new Date(row.starts_at).getTime() > latestRevocation
    );
  }

  return rows.filter(row => row.source !== 'admin_override' && row.source !== 'revoked');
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
