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
    const params = new URLSearchParams(window.location.search);
    const recoveryFlow = params.get('flow') === 'recovery' ||
      new URLSearchParams(window.location.hash.replace(/^#/, '')).get('type') === 'recovery';

    const { data: authListener } = sb.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (recoveryFlow && (event === 'SIGNED_IN' || session))) {
        setReady(true);
        setChecking(false);
      }
    });

    (async () => {
      try {
        // Supabase may return a recovery session in the URL fragment (implicit flow).
        // Restore it explicitly before checking the session so the form does not race
        // the global auth listener during the redirect from the email link.
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const hashType = hashParams.get('type');
        if (recoveryFlow && hashType === 'recovery' && accessToken && refreshToken) {
          const { data: restored, error: restoreError } = await sb.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (restoreError) throw restoreError;
          if (!active) return;
          if (!restored?.session) throw new Error('Nie udało się odtworzyć sesji odzyskiwania.');
          setReady(true);
          setChecking(false);
          window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
          return;
        }

        const hashError = hashParams.get('error_description');
        if (hashError) throw new Error(hashError.replace(/\\+/g, ' '));

        const code = params.get('code');
        if (code) {
          const { error: exchangeError } = await sb.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
          if (!active) return;
          setReady(true);
          setChecking(false);
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('code');
          window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
          return;
        }

        const { data, error: sessionError } = await sb.auth.getSession();
        if (!active) return;
        if (sessionError) throw sessionError;
        if (recoveryFlow && data?.session) setReady(true);
        else if (!recoveryFlow) setError('Otwórz link do zmiany hasła bezpośrednio z wiadomości e-mail.');
        setChecking(false);
      } catch (_error) {
        if (!active) return;
        setError('Link do zmiany hasła jest nieprawidłowy lub wygasł. Poproś o nowy link.');
        setChecking(false);
      }
    })();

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
        const code = updateError.code || '';
        const message = (updateError.message || '').toLowerCase();
        if (code === 'same_password' || message.includes('different from the old password')) {
          setError('Wybierz hasło inne niż obecne.');
        } else if (code === 'weak_password' || message.includes('password should be')) {
          setError('To hasło jest zbyt słabe. Wybierz inne, trudniejsze hasło.');
        } else {
          setError('Nie udało się zmienić hasła. Link mógł wygasnąć — wyślij nowy.');
        }
        return;
      }
      setDone(true);
      window.setTimeout(() => router.replace('/panel/'), 1800);
    } catch (_error) {
      setError('Wystąpił problem. Poproś o nowy link i spróbuj ponownie.');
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
          <p className="hint">{error || 'Link do zmiany hasła jest nieprawidłowy lub wygasł. Poproś o nowy link.'}</p>
          <div className="msg err" role="alert">Nie znaleźliśmy aktywnej sesji odzyskiwania hasła.</div>
        </>
      )}
      <div className="auth-links">
        <Link href="/zapomniane-haslo/">Wyślij nowy link do zmiany hasła</Link>
        <Link href="/logowanie/">Wróć do logowania</Link>
      </div>
    </AuthShell>
  );
}
