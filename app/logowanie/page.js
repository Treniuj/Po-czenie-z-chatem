'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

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
  const [noAccessPrompt, setNoAccessPrompt] = useState(false);

  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

  useEffect(() => {
    const wantsCheckout = new URLSearchParams(window.location.search).get('next') === 'checkout';
    setReturnToCheckout(wantsCheckout);
    if (!wantsCheckout) return;

    let cancelled = false;
    (async () => {
      const { data } = await getSupabase().auth.getSession();
      if (!data.session?.user) return;
      const result = await checkAccess(data.session.user);
      if (cancelled) return;
      if (result.error) setError(result.error);
      else if (result.active) router.replace('/panel/');
      else setNoAccessPrompt(true);
    })();
    return () => { cancelled = true; };
  }, [router]);

  async function checkAccess(user) {
    const sb = getSupabase();
    const { data: adminRow, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (adminError) return { error: 'Nie udało się sprawdzić uprawnień konta. Spróbuj ponownie za chwilę.' };
    if (adminRow) return { active: true };

    const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
    if (syncError) return { error: 'Nie udało się teraz potwierdzić płatności. Spróbuj ponownie za chwilę.' };

    const { data: access, error: accessError } = await sb
      .from('access_periods')
      .select('starts_at,ends_at')
      .eq('user_id', user.id)
      .lte('starts_at', new Date().toISOString())
      .gt('ends_at', new Date().toISOString())
      .order('ends_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (accessError) return { error: 'Nie udało się sprawdzić statusu dostępu. Spróbuj ponownie za chwilę.' };
    const active = Boolean(access && new Date(access.starts_at).getTime() <= Date.now() && new Date(access.ends_at).getTime() > Date.now());
    return { active };
  }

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
    setResendMessage('Jeśli konto wymaga potwierdzenia, wysłaliśmy nowy link na podany adres. Sprawdź też folder Spam.');
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { data, error: signInError } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setBusy(false);
      const message = (signInError.message || '').toLowerCase();
      if (message.includes('confirm')) setError('Najpierw potwierdź adres e-mail, klikając link z wiadomości.');
      else setError('Nieprawidłowy adres e-mail lub hasło.');
      return;
    }

    const result = await checkAccess(data.user);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.active) router.replace('/panel/');
    else setNoAccessPrompt(true);
  }

  function cancelPurchase() {
    router.replace('/');
  }

  return (
    <AuthShell>
      <h1>Zaloguj się</h1>
      <p className="hint">{returnToCheckout ? 'Po zalogowaniu sprawdzimy status Twojego dostępu.' : 'Zaloguj się, aby przejść do Tren!uj.'}</p>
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
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Sprawdzam dostęp…' : 'Zaloguj się'}</button>
      </form>
      <div className="auth-links">
        <button type="button" className="auth-resend-link" onClick={resendConfirmation} disabled={resendBusy}>{resendBusy ? 'Wysyłam link…' : 'Nie dostałeś linku potwierdzającego? Wyślij ponownie'}</button>
        {resendMessage && <div className="msg ok" role="status">{resendMessage}</div>}
        <Link href={returnToCheckout ? '/rejestracja/?next=checkout' : '/rejestracja/'}>Nie masz konta? Załóż je</Link>
      </div>

      {noAccessPrompt && (
        <div role="presentation" style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'grid', placeItems: 'center', padding: '20px', background: 'rgba(17,17,17,.58)' }}>
          <section role="dialog" aria-modal="true" aria-labelledby="access-dialog-title" style={{ width: 'min(100%, 480px)', padding: '32px', borderRadius: '24px', background: '#fff', boxShadow: '0 24px 80px rgba(0,0,0,.2)', textAlign: 'center' }}>
            <div style={{ width: '52px', height: '52px', margin: '0 auto 18px', display: 'grid', placeItems: 'center', borderRadius: '16px', background: '#fff0f7', color: '#ed2587', fontSize: '25px' }}>!</div>
            <h2 id="access-dialog-title" style={{ margin: '0 0 10px', color: '#171717', fontSize: '26px', lineHeight: 1.15 }}>Nie masz jeszcze dostępu do Tren!uj</h2>
            <p style={{ margin: '0 0 24px', color: '#666', lineHeight: 1.55 }}>Kup dostęp na 365 dni i odblokuj wszystkie treningi oraz funkcje platformy.</p>
            <a className="btn" href={checkoutUrl} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', boxSizing: 'border-box' }}>Przejdź do płatności <span>→</span></a>
            <button type="button" onClick={cancelPurchase} style={{ marginTop: '14px', padding: '10px 18px', border: 0, background: 'transparent', color: '#666', font: 'inherit', fontWeight: 600, cursor: 'pointer' }}>Anuluj</button>
          </section>
        </div>
      )}
    </AuthShell>
  );
}
