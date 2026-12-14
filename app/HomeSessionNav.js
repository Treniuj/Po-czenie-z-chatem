'use client';

import { useEffect } from 'react';
import { getSupabase } from '../lib/supabase';
import { hasActiveAccess } from '../lib/access-control';

export default function HomeSessionNav() {
  useEffect(() => {
    let alive = true;

    const sync = async () => {
      const sb = getSupabase();
      const { data: { session } } = await sb.auth.getSession();
      if (!alive || !session?.user) return;

      const user = session.user;
      const [{ data: adminRow, error: adminError }, { data: accessRows, error: accessError }] = await Promise.all([
        sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle(),
        sb.from('access_periods').select('starts_at,ends_at').eq('user_id', user.id),
      ]);

      if (!alive) return;

      // If access status cannot be verified, keep the landing page and purchase option available.
      const hasAccess = !adminError && !accessError && (
        Boolean(adminRow) || hasActiveAccess(accessRows || [])
      );

      if (!hasAccess && !adminError && !accessError && user.user_metadata?.checkout_after_confirm === true) {
        const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';
        const { error: metadataError } = await sb.auth.updateUser({
          data: { ...user.user_metadata, checkout_after_confirm: false },
        });

        if (!alive) return;
        if (!metadataError) {
          window.location.replace(checkoutUrl);
          return;
        }
      }

      if (hasAccess) {
        const currentUrl = new URL(window.location.href);
        const isRecoveryFlow = currentUrl.pathname.startsWith('/nowe-haslo') ||
          currentUrl.searchParams.has('code') ||
          currentUrl.searchParams.get('flow') === 'recovery' ||
          currentUrl.searchParams.get('type') === 'recovery' ||
          new URLSearchParams(currentUrl.hash.replace(/^#/, '')).get('type') === 'recovery';

        // Returning customers, beta testers and admins should land directly in the app.
        if (currentUrl.pathname === '/' && !isRecoveryFlow) {
          window.location.replace('/panel/');
          return;
        }
      }

      const nav = document.querySelector('header nav');
      if (nav) {
        const links = nav.querySelectorAll('a');
        if (links[0]) {
          links[0].href = '/panel/';
          links[0].textContent = 'Mój panel';
        }
        if (links[1] && hasAccess) {
          links[1].href = '/panel/';
          links[1].textContent = 'Przejdź do panelu';
        }
      }

      if (hasAccess) {
        document.querySelectorAll('a[href*="/rejestracja/"]').forEach((link) => {
          link.href = '/panel/';
          link.textContent = 'Przejdź do panelu';
          link.setAttribute('aria-label', 'Przejdź do panelu Tren!uj');
        });
        document.querySelectorAll('.floating-buy').forEach((bar) => {
          bar.setAttribute('aria-label', 'Przejdź do panelu Tren!uj');
        });
      }
    };

    sync();
    const { data: listener } = getSupabase().auth.onAuthStateChange(() => {
      sync();
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return null;
}
