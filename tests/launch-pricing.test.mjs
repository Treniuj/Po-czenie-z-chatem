import test from 'node:test';
import assert from 'node:assert/strict';
import { getCheckoutUrl } from '../lib/checkout-url.mjs';

test('zachowuje ten sam link Ecomfly przed i po końcu promocji', () => {
  const previous = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL;
  process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL = 'https://ecomfly.example/checkout';

  assert.equal(getCheckoutUrl(Date.parse('2027-01-15T23:59:59+01:00')), 'https://ecomfly.example/checkout');
  assert.equal(getCheckoutUrl(Date.parse('2027-01-16T00:00:00+01:00')), 'https://ecomfly.example/checkout');

  if (previous === undefined) delete process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL;
  else process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL = previous;
});

test('używa obecnego linku Ecomfly, jeśli zmienna środowiskowa nie jest ustawiona', () => {
  const previous = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL;
  delete process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL;
  assert.equal(getCheckoutUrl(), 'https://ecomfly.shop/c/h7ktucjt');
  if (previous !== undefined) process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL = previous;
});
