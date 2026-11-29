'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function ZapomnianeHaslo() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + '/nowe-haslo/',
    });
    setBusy(false);
    setSent(true); // zawsze ta sama odpowiedź, żeby nie ujawniać, które adresy mają konto
  }

  return (
    <AuthShell>
      <h1>Odzyskaj hasło</h1>
      {sent ? (
        <div className="msg ok">Jeśli konto z tym adresem istnieje, wysłaliśmy na nie link do ustawienia nowego hasła.</div>
      ) : (
        <>
          <p className="hint">Podaj adres e-mail, a wyślemy Ci link do ustawienia nowego hasła.</p>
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
