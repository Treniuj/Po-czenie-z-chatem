'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function ZapomnianeHaslo() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error: resetError } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + '/nowe-haslo/',
      });
      setBusy(false);
      if (resetError) {
        setError('Nie udało się wysłać wiadomości. Sprawdź adres i spróbuj ponownie później.');
        return;
      }
      setSent(true); // Ta sama odpowiedź nie ujawnia, które adresy mają konto.
    } catch (_error) {
      setBusy(false);
      setError('Nie udało się połączyć z usługą poczty. Spróbuj ponownie później.');
    }
  }

  return (
    <AuthShell>
      <h1>Odzyskaj hasło</h1>
      {sent ? (
        <div className="msg ok">Jeśli konto z tym adresem istnieje, wysłaliśmy na nie link do ustawienia nowego hasła.</div>
      ) : (
        <>
          <p className="hint">Podaj adres e-mail, a wyślemy Ci link do ustawienia nowego hasła.</p>
          {error && <div className="msg err" role="alert">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="field">
              <label htmlFor="email">Adres e-mail</label>
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <button className="btn" type="submit" disabled={busy}>{busy ? 'Wysyłam…' : 'Wyślij link'}</button>
          </form>
        </>
      )}
      <div className="auth-links">
        <Link href="/logowanie/">Wróć do logowania</Link>
      </div>
    </AuthShell>
  );
}
