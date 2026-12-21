const PROMO_END = Date.parse('2027-01-16T00:00:00+01:00');

export function getCheckoutUrl(now = Date.now()) {
  if (now < PROMO_END) {
    return process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';
  }

  return process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL_AFTER_LAUNCH || null;
}
