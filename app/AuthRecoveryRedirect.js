'use client';

import { useEffect } from 'react';
import { getSupabase } from '../lib/supabase';
import { getCheckoutUrl } from '../lib/checkout-url.mjs';
import { hasPendingCheckout } from '../lib/checkout-intent.mjs';

export default function AuthRecoveryRedirect() {
  useEffect(() => {
    let checkoutRedirectStarted = false;

    const redirectToCheckoutIfRequested = (session) => {
      if (checkoutRedirectStarted || !hasPendingCheckout(session, window.location.pathname)) return;

      const checkoutUrl = getCheckoutUrl();
      if (!checkoutUrl) return;

      checkoutRedirectStarted = true;
      // Clear the one-time intent before leaving, so a failed update cannot create a redirect loop.
      window.setTimeout(async () => {
        try {
          const { error } = await getSupabase().auth.updateUser({
            data: { checkout_after_confirm: false },
          });
          if (error) {
            checkoutRedirectStarted = false;
            return;
          }
          window.location.replace(checkoutUrl);
        } catch {
          checkoutRedirectStarted = false;
        }
      }, 0);
    };

    const redirectToResetForm = () => {
      if (window.location.pathname.startsWith('/nowe-haslo')) return;

      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const query = new URLSearchParams(window.location.search);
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
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        redirectToCheckoutIfRequested(session);
      }

      if (event === 'PASSWORD_RECOVERY' && !window.location.pathname.startsWith('/nowe-haslo')) {
        const next = new URL('/nowe-haslo/', window.location.origin);
        next.search = window.location.search;
        next.searchParams.set('flow', 'recovery');
        next.hash = window.location.hash;
        window.location.replace(next.toString());
      }
    });

    getSupabase().auth.getSession()
      .then(({ data }) => redirectToCheckoutIfRequested(data.session))
      .catch(() => {});

    return () => listener.subscription.unsubscribe();
  }, []);

  return null;
}
