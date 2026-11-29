'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function NoweHaslo() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) setReady(true);
    });
    sb.auth.getSession().then(({ data: d }) => {
      if (d.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Hasło musi mieć co najmniej 8 znaków.');
    setBusy(true);
    const { error: err } = await getSupabase().auth.updateUser({ password });
    setBusy(false);
    if (err) return setError('Nie udało się zmienić hasła. Poproś o nowy link i spróbuj ponownie.');
    setDone(true);
    setTimeout(() => router.push('/panel/'), 1500);
  }

  return (
    <AuthShell>
      <h1>Nowe hasło</h1>
      {done ? (
        <div className="msg ok">Hasło zostało zmienione. Za chwilę przejdziesz do panelu.</div>
      ) : ready ? (
        <>
          {error && <div className="msg err" role="alert">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="password">Nowe hasło (min. 8 znaków)</label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            </div>
            <button className="btn" type="submit" disabled={busy}>{busy ? 'Zapisuję…' : 'Zapisz hasło'}</button>
          </form>
        </>
      ) : (
        <p className="hint">Sprawdzamy link. Jeśli ten komunikat nie znika, link mógł wygasnąć. Poproś o nowy.</p>
      )}
      <div className="auth-links">
        <Link href="/zapomniane-haslo/">Poproś o nowy link</Link>
      </div>
    </AuthShell>
  );
}
