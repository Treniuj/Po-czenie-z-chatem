export function getCheckoutUrl() {
  // Cena produktu jest zmieniana ręcznie w Ecomfly. Link pozostaje ten sam.
  return process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';
}
