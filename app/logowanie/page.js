'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase, setRemember } from '../../lib/supabase';

export default function Logowanie() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRememberState] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    setRemember(remember);
    const { error: err } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      const m = (err.message || '').toLowerCase();
      if (m.includes('confirm')) setError('Najpierw potwierdź adres e-mail, klikając link z wiadomości od nas.');
      else setError('Nieprawidłowy adres e-mail lub hasło.');
      return;
    }
    router.push('/panel/');
  }

  return (
    <AuthShell>
      <h1>Zaloguj się</h1>
      <p className="hint">Wróć do swoich treningów.</p>
      {error && <div className="msg err" role="alert">{error}</div>}
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="email">Adres e-mail</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Hasło</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRememberState(e.target.checked)} />
          <span>Zostań zalogowany na tym urządzeniu</span>
        </label>
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Loguję…' : 'Zaloguj się'}</button>
      </form>
      <div className="auth-links">
        <Link href="/zapomniane-haslo/">Nie pamiętasz hasła?</Link>
        <Link href="/rejestracja/">Nie masz konta? Załóż je</Link>
      </div>
    </AuthShell>
  );
}
