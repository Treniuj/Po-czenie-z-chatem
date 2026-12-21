export function hasPendingCheckout(session, pathname = '') {
  if (typeof pathname === 'string' && pathname.startsWith('/nowe-haslo')) return false;
  return session?.user?.user_metadata?.checkout_after_confirm === true;
}
