'use client';

import { useEffect } from 'react';
import { getSupabase } from '../lib/supabase';

export default function HomeSessionNav() {
  useEffect(() => {
    let alive = true;
    const sync = async () => {
      const { data: { session } } = await getSupabase().auth.getSession();
      if (!alive || !session?.user) return;
      const nav = document.querySelector('header nav');
      if (!nav) return;
      const links = nav.querySelectorAll('a');
      if (links[0]) { links[0].href = '/panel/'; links[0].textContent = 'Mój panel'; }
      if (links[1]) { links[1].href = '/panel/'; links[1].textContent = 'Otwórz panel'; }
    };
    sync();
    const { data: listener } = getSupabase().auth.onAuthStateChange(sync);
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);
  return null;
}
