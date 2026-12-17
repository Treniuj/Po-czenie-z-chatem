'use client';

import { useEffect } from 'react';
import { getSupabase } from '../lib/supabase';

export default function AuthRecoveryRedirect() {
  useEffect(() => {
    let checkoutRedirectStarted = false;

    const redirectToCheckoutIfRequested = (session) => {
      if (checkoutRedirectStarted || window.location.pathname.startsWith('/nowe-haslo')) return;
      if (!session?.user?.user_metadata?.checkout_after_confirm) return;

      checkoutRedirectStarted = true;
      // Leave the auth-state callback before updating user metadata to avoid
      // holding Supabase's auth lock while the update request is in flight.
      setTimeout(async () => {
        try {
          await getSupabase().auth.updateUser({ data: { checkout_after_confirm: false } });
        } catch {
          // The checkout redirect is still useful if metadata cleanup fails.
        }
        const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';
        window.location.replace(checkoutUrl);
      }, 0);
    };

    const redirectToResetForm = () => {
      if (window.location.pathname.startsWith('/nowe-haslo')) return;

      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const query = new URLSearchParams(window.location.search);

      // A PKCE `?code=...` also appears in ordinary email-confirmation links.
      // Only explicit recovery markers may send the user to the password-reset page.
      const isRecovery = hash.get('type') === 'recovery' ||
        query.get('type') === 'recovery' ||
        query.get('flow') === 'recovery';

      if (isRecovery) {
        const next = new URL('/nowe-haslo/', window.location.origin);
        next.search = window.location.search;
        next.searchParams.set('flow', 'recovery');
        next.hash = window.location.hash;
        window.location.replace(next.toString());
      }
    };

    redirectToResetForm();
    const { data: listener } = getSupabase().auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') redirectToCheckoutIfRequested(session);\n\n      if (event === 'PASSWORD_RECOVERY' && !window.location.pathname.startsWith('/nowe-haslo')) {
        const next = new URL('/nowe-haslo/', window.location.origin);
        next.search = window.location.search;
        next.searchParams.set('flow', 'recovery');
        next.hash = window.location.hash;
        window.location.replace(next.toString());
      }
    });

    getSupabase().auth.getSession().then(({ data }) => redirectToCheckoutIfRequested(data.session)).catch(() => {});
    return () => listener.subscription.unsubscribe();
  }, []);

  return null;
}
