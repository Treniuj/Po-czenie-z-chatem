import { createClient } from '@supabase/supabase-js';

let client;

// "Zapamiętaj mnie": localStorage (sesja zostaje po zamknięciu przeglądarki)
// albo sessionStorage (sesja trwa do zamknięcia karty).
export function setRemember(remember) {
  localStorage.setItem('trenuj_remember', remember ? '1' : '0');
  client = undefined;
}

export function getSupabase() {
  if (client) return client;
  const remember = localStorage.getItem('trenuj_remember') !== '0';
  client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: remember ? window.localStorage : window.sessionStorage,
      },
    }
  );
  return client;
}
