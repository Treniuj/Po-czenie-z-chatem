import { createClient } from '@supabase/supabase-js';

let client;

// "Zapamiętaj mnie": localStorage (sesja zostaje po zamknięciu przeglądarki)
// albo sessionStorage (sesja trwa do zamknięcia karty).
export function setRemember(remember) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem('trenuj_remember', '1');
  client = undefined;
}

export function getSupabase() {
  if (client) return client;

  // Strony są generowane statycznie również po stronie serwera.
  // Nie odczytujemy wtedy localStorage ani window.
  const isBrowser = typeof window !== 'undefined';
  const remember = true;
  const options = {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  };

  if (isBrowser) {
    options.auth.storage = remember ? window.localStorage : window.sessionStorage;
  }

  client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_KEY,
    options
  );
  return client;
}
