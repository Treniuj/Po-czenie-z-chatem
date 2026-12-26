import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessPlatform, hasActiveAccess } from '../lib/access-control.mjs';

const now = Date.parse('2026-12-08T12:00:00.000Z');

test('administrator access does not depend on a paid access period', () => {
  assert.equal(canAccessPlatform({ isAdmin: true, accessRows: [], now }), true);
});

test('regular users need an active access period', () => {
  assert.equal(canAccessPlatform({
    isAdmin: false,
    accessRows: [{ starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2027-12-01T00:00:00.000Z' }],
    now,
  }), true);
});

test('expired or future access periods do not unlock the platform', () => {
  assert.equal(hasActiveAccess([{ starts_at: '2025-01-01T00:00:00.000Z', ends_at: '2026-01-01T00:00:00.000Z' }], now), false);
  assert.equal(hasActiveAccess([{ starts_at: '2027-01-01T00:00:00.000Z', ends_at: '2028-01-01T00:00:00.000Z' }], now), false);
});

test('an access period is active at its start and expires at its end', () => {
  const row = { starts_at: '2026-12-08T12:00:00.000Z', ends_at: '2026-12-09T12:00:00.000Z' };
  assert.equal(hasActiveAccess([row], now), true);
  assert.equal(hasActiveAccess([row], Date.parse(row.ends_at)), false);
});

test('administrator override takes precedence over a longer Ecomfly period', () => {
  const rows = [
    { source: 'ecomfly', starts_at: '2026-01-01T00:00:00.000Z', ends_at: '2027-12-01T00:00:00.000Z' },
    { source: 'admin_override', starts_at: '2026-12-08T12:00:00.000Z', ends_at: '2026-12-08T12:00:00.000Z' },
  ];
  assert.equal(hasActiveAccess(rows, now), false);
});

test('active administrator override grants access even when purchase period expired', () => {
  const rows = [
    { source: 'ecomfly', starts_at: '2025-01-01T00:00:00.000Z', ends_at: '2026-01-01T00:00:00.000Z' },
    { source: 'admin_override', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2027-01-01T00:00:00.000Z' },
  ];
  assert.equal(hasActiveAccess(rows, now), true);
});

test('without an administrator override normal Ecomfly access is unchanged', () => {
  const rows = [{ source: 'ecomfly', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2027-01-01T00:00:00.000Z' }];
  assert.equal(hasActiveAccess(rows, now), true);
});


test('an Ecomfly sync cannot restore access while an expired administrator revocation marker exists', () => {
  const rows = [
    { source: 'ecomfly', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2027-12-01T00:00:00.000Z' },
    { source: 'admin_override', starts_at: '2026-12-08T12:00:00.000Z', ends_at: '2026-12-08T12:00:00.000Z' },
  ];
  assert.equal(hasActiveAccess(rows, now), false);
});

test('a new manual grant restores access after the revocation marker is removed', () => {
  const rows = [{ source: 'manual', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2027-12-01T00:00:00.000Z' }];
  assert.equal(hasActiveAccess(rows, now), true);
});


test('legacy revoked marker blocks an older still-active Ecomfly period', () => {
  const rows = [
    { source: 'ecomfly', starts_at: '2026-12-23T10:35:44.679Z', ends_at: '2027-12-23T10:35:44.679Z' },
    { source: 'revoked', starts_at: '2026-12-23T10:35:44.679Z', ends_at: '2026-12-26T10:43:20.620Z' },
  ];
  assert.equal(hasActiveAccess(rows, Date.parse('2026-12-26T11:00:00.000Z')), false);
});

test('a genuinely newer Ecomfly purchase restores access after a legacy revocation', () => {
  const rows = [
    { source: 'ecomfly', starts_at: '2026-12-23T10:35:44.679Z', ends_at: '2027-12-23T10:35:44.679Z' },
    { source: 'revoked', starts_at: '2026-12-23T10:35:44.679Z', ends_at: '2026-12-26T10:43:20.620Z' },
    { source: 'ecomfly', starts_at: '2026-12-26T11:00:00.000Z', ends_at: '2027-12-26T11:00:00.000Z' },
  ];
  assert.equal(hasActiveAccess(rows, Date.parse('2026-12-26T11:01:00.000Z')), true);
});


test('read-only history does not grant paid training access to revoked or expired users', () => {
  const revoked = [{ source: 'revoked', starts_at: '2026-12-01T00:00:00.000Z', ends_at: '2026-12-08T12:00:00.000Z' }];
  const expired = [{ source: 'ecomfly', starts_at: '2025-01-01T00:00:00.000Z', ends_at: '2026-01-01T00:00:00.000Z' }];
  assert.equal(canAccessPlatform({ accessRows: revoked, now }), false);
  assert.equal(canAccessPlatform({ accessRows: expired, now }), false);
  assert.equal(canAccessPlatform({ isAdmin: true, accessRows: [], now }), true);
});
