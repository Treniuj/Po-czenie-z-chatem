import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPendingCheckout } from '../lib/checkout-intent.mjs';

test('resumes checkout after email confirmation when the session carries the intent', () => {
  const session = { user: { user_metadata: { checkout_after_confirm: true } } };
  assert.equal(hasPendingCheckout(session, '/logowanie/'), true);
});

test('does not resume checkout when no intent is stored', () => {
  assert.equal(hasPendingCheckout({ user: { user_metadata: {} } }, '/logowanie/'), false);
  assert.equal(hasPendingCheckout(null, '/logowanie/'), false);
});

test('does not redirect password recovery to checkout', () => {
  const session = { user: { user_metadata: { checkout_after_confirm: true } } };
  assert.equal(hasPendingCheckout(session, '/nowe-haslo/'), false);
});
