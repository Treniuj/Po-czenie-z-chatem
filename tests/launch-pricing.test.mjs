import test from 'node:test';
import assert from 'node:assert/strict';
import { getCheckoutUrl } from '../lib/checkout-url.mjs';

test('wybiera promocyjny link płatności do końca 15 stycznia 2027', () => {
  const previousPromo = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL;
  const previousRegular = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH;
  process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL = 'https://ecomfly.example/promo';
  process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH = 'https://ecomfly.example/regular';

  assert.equal(getCheckoutUrl(Date.parse('2027-01-15T23:59:59+01:00')), 'https://ecomfly.example/promo');
  assert.equal(getCheckoutUrl(Date.parse('2027-01-16T00:00:00+01:00')), 'https://ecomfly.example/regular');

  if (previousPromo === undefined) delete process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL;
  else process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL = previousPromo;
  if (previousRegular === undefined) delete process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH;
  else process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH = previousRegular;
});

test('nie kieruje do starej płatności 89 zł po zakończeniu promocji bez nowego linku', () => {
  const previousRegular = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH;
  delete process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH;
  assert.equal(getCheckoutUrl(Date.parse('2027-01-16T00:00:00+01:00')), null);
  if (previousRegular !== undefined) process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH = previousRegular;
});
