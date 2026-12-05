'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function NoweHaslo() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    let active = true;

    // Najpierw nasłuchujemy zdarzenia odzyskiwania hasła, a potem sprawdzamy
    // sesję. Dzięki temu nie tracimy zdarzenia PASSWORD_RECOVERY po powrocie z e-maila.
    const { data: authListener } = sb.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || session) {
        setReady(true);
        setChecking(false);
      }
    });

    sb.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (data?.session) setReady(true);
      if (sessionError) setError('Nie udało się zweryfikować linku. Poproś o nowy link.');
      setChecking(false);
    }).catch(() => {
      if (!active) return;
      setError('Nie udało się zweryfikować linku. Poproś o nowy link.');
      setChecking(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Hasło musi mieć co najmniej 8 znaków.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Wpisane hasła nie są takie same.');
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await getSupabase().auth.updateUser({ password });
      if (updateError) {
        setError('Nie udało się zmienić hasła. Poproś o nowy link i spróbuj ponownie.');
        return;
      }
      setDone(true);
      setTimeout(() => router.push('/panel/'), 1500);
    } catch (_error) {
      setError('Wystąpił problem. Spróbuj ponownie lub poproś o nowy link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <h1>Ustaw nowe hasło</h1>
      {done ? (
        <div className="msg ok" role="status">Hasło zostało zmienione. Za chwilę przejdziesz do panelu.</div>
      ) : checking ? (
        <p className="hint">Weryfikujemy link do zmiany hasła…</p>
      ) : ready ? (
        <>
          <p className="hint">Wpisz nowe hasło, a następnie powtórz je, aby potwierdzić zmianę.</p>
          {error && <div className="msg err" role="alert">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="password">Nowe hasło (min. 8 znaków)</label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
            <div className="field">
              <label htmlFor="confirmPassword">Powtórz nowe hasło</label>
              <input id="confirmPassword" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
            <button className="btn" type="submit" disabled={busy}>{busy ? 'Zapisuję…' : 'Zmień hasło'}</button>
          </form>
        </>
      ) : (
        <>
          <p className="hint">Link do zmiany hasła jest nieprawidłowy lub wygasł. Poproś o nowy link i otwórz go z wiadomości e-mail.</p>
          {error && <div className="msg err" role="alert">{error}</div>}
        </>
      )}
      <div className="auth-links">
        <Link href="/zapomniane-haslo/">Wyślij nowy link do zmiany hasła</Link>
        <Link href="/logowanie/">Wróć do logowania</Link>
      </div>
    </AuthShell>
  );
}
