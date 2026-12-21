'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { getCheckoutUrl } from '../../lib/checkout-url.mjs';

export default function Logowanie() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [resendBusy, setResendBusy] = useState(false);
  const [returnToCheckout, setReturnToCheckout] = useState(false);

  useEffect(() => {
    const wantsCheckout = new URLSearchParams(window.location.search).get('next') === 'checkout';
    setReturnToCheckout(wantsCheckout);
    if (wantsCheckout) {
      getSupabase().auth.getSession().then(({ data }) => {
        if (data.session?.user) {
          const url = getCheckoutUrl();
          if (url) window.location.replace(url);
          else setError('Cena regularna 119 zł jest aktywna, ale link płatności Ecomfly dla tej ceny nie został jeszcze skonfigurowany.');
        }
      });
    }
  }, []);

  async function resendConfirmation() {
    setError('');
    setResendMessage('');
    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setError('Najpierw wpisz adres e-mail, na który było zakładane konto.');
      return;
    }
    setResendBusy(true);
    const { error: resendError } = await getSupabase().auth.resend({
      type: 'signup',
      email: normalizedEmail,
      options: { emailRedirectTo: `https://treniuj.pl/logowanie/${returnToCheckout ? '?next=checkout' : ''}` },
    });
    setResendBusy(false);
    if (resendError) {
      const message = (resendError.message || '').toLowerCase();
      if (message.includes('rate') || message.includes('too many')) setError('Odczekaj chwilę przed ponowną próbą wysłania linku.');
      else setError('Nie udało się wysłać linku. Sprawdź adres e-mail i spróbuj ponownie za chwilę.');
      return;
    }
    setResendMessage('Jeśli konto wymaga potwierdzenia, wysłałem nowy link na podany adres. Sprawdź też folder Spam.');
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { error: err } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      const m = (err.message || '').toLowerCase();
      if (m.includes('confirm')) setError('Najpierw potwierdź adres e-mail, klikając link z wiadomości ode mnie.');
      else setError('Nieprawidłowy adres e-mail lub hasło.');
      return;
    }
    if (returnToCheckout) {
      const url = getCheckoutUrl();
      if (url) window.location.assign(url);
      else setError('Cena regularna 119 zł jest aktywna, ale link płatności Ecomfly dla tej ceny nie został jeszcze skonfigurowany.');
    } else router.push('/panel/');
  }

  return (
    <AuthShell>
      <h1>Zaloguj się</h1>
      <p className="hint">{returnToCheckout ? 'Po zalogowaniu przejdziesz bezpośrednio do bezpiecznego formularza zakupu.' : 'Zaloguj się raz — pozostaniesz zalogowany na tym urządzeniu, także po powrocie na stronę główną.'}</p>
      {error && <div className="msg err" role="alert">{error}</div>}
      <form onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="email">Adres e-mail</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Hasło</label>
          <div className="password-input-wrap" style={{ position: 'relative' }}>
            <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required style={{ paddingRight: '6.5rem' }} />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'} aria-pressed={showPassword} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', border: 0, background: 'transparent', color: 'var(--muted, #666)', cursor: 'pointer', font: 'inherit', padding: '0.25rem' }}>
              {showPassword ? 'Ukryj' : 'Pokaż'}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '9px' }}>
            <Link href="/zapomniane-haslo/" style={{ color: 'var(--pink-dark)', fontSize: '14px', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: '3px' }}>
              Nie pamiętasz hasła? Ustaw nowe
            </Link>
          </div>
        </div>
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Loguję…' : 'Zaloguj się'}</button>
      </form>
      <div className="auth-links">
        <button type="button" className="auth-resend-link" onClick={resendConfirmation} disabled={resendBusy}>{resendBusy ? 'Wysyłam link…' : 'Nie dostałeś linku potwierdzającego? Wyślij ponownie'}</button>
        {resendMessage && <div className="msg ok" role="status">{resendMessage}</div>}
        <Link href={returnToCheckout ? '/rejestracja/?next=checkout' : '/rejestracja/'}>Nie masz konta? Załóż je</Link>
      </div>
    </AuthShell>
  );
}
