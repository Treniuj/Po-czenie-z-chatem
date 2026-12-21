'use client';

import { useEffect } from 'react';
import { getSupabase } from '../lib/supabase';
import { getCheckoutUrl } from '../lib/checkout-url.mjs';
import { hasPendingCheckout } from '../lib/checkout-intent.mjs';
import { hasActiveAccess } from '../lib/access-control';

export default function AuthRecoveryRedirect() {
  useEffect(() => {
    let checkoutRedirectStarted = false;

    const redirectToCheckoutIfRequested = (session) => {
      if (checkoutRedirectStarted || !hasPendingCheckout(session, window.location.pathname)) return;

      const checkoutUrl = getCheckoutUrl();
      if (!checkoutUrl) return;

      checkoutRedirectStarted = true;
      // Run after the auth callback, and avoid sending existing customers to checkout again.
      window.setTimeout(async () => {
        try {
          const sb = getSupabase();
          const user = session.user;
          const [{ data: adminRow, error: adminError }, { data: accessRows, error: accessError }] = await Promise.all([
            sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle(),
            sb.from('access_periods').select('starts_at,ends_at').eq('user_id', user.id),
          ]);

          if (adminError || accessError) {
            checkoutRedirectStarted = false;
            return;
          }

          const hasAccess = Boolean(adminRow) || hasActiveAccess(accessRows || []);
          const { error } = await sb.auth.updateUser({
            data: { checkout_after_confirm: false },
          });
          if (error) {
            checkoutRedirectStarted = false;
            return;
          }

          if (!hasAccess) window.location.replace(checkoutUrl);
          else checkoutRedirectStarted = false;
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
