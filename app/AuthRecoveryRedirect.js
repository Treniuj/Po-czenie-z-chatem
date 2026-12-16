'use client';

import { useEffect } from 'react';
import { getSupabase } from '../lib/supabase';

export default function AuthRecoveryRedirect() {
  useEffect(() => {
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
    const { data: listener } = getSupabase().auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && !window.location.pathname.startsWith('/nowe-haslo')) {
        const next = new URL('/nowe-haslo/', window.location.origin);
        next.search = window.location.search;
        next.searchParams.set('flow', 'recovery');
        next.hash = window.location.hash;
        window.location.replace(next.toString());
      }
    });

    getSupabase().auth.getSession().catch(() => {});
    return () => listener.subscription.unsubscribe();
  }, []);

  return null;
}
