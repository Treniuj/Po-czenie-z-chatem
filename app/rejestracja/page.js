'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function Rejestracja() {
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [returnToCheckout, setReturnToCheckout] = useState(false);
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

  useEffect(() => {
    const wantsCheckout = new URLSearchParams(window.location.search).get('next') === 'checkout';
    setReturnToCheckout(wantsCheckout);
    if (wantsCheckout) {
      getSupabase().auth.getSession().then(({ data }) => {
        if (data.session?.user) window.location.replace(checkoutUrl);
      });
    }
  }, [checkoutUrl]);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    const nick = nickname.trim();
    if (nick.length < 2 || nick.length > 30) return setError('Pseudonim musi mieć od 2 do 30 znaków.');
    if (password.length < 8) return setError('Hasło musi mieć co najmniej 8 znaków.');
    if (!adult) return setError('Platforma jest przeznaczona dla osób, które ukończyły 18 lat.');
    if (!terms) return setError('Aby założyć konto, zaakceptuj regulamin i politykę prywatności.');

    setBusy(true);
    const { data: signUpData, error: err } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin + '/logowanie/' + (returnToCheckout ? '?next=checkout' : ''),
        data: { nickname: nick, adult_confirmed: true },
      },
    });
    setBusy(false);

    if (err) {
      const m = (err.message || '').toLowerCase();
      if (m.includes('already')) setError('Konto z tym adresem e-mail już istnieje. Spróbuj się zalogować.');
      else if (m.includes('database')) setError('Nie udało się utworzyć konta. Ten pseudonim może być już zajęty, wybierz inny.');
      else if (m.includes('password')) setError('Hasło jest zbyt słabe. Użyj dłuższego hasła.');
      else setError('Nie udało się założyć konta. Spróbuj ponownie za chwilę.');
      return;
    }
    if (returnToCheckout && signUpData.session?.user) {
      window.location.assign(checkoutUrl);
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <AuthShell>
        <h1>Sprawdź skrzynkę</h1>
        <p className="hint">
          Jeśli ten adres nie był wcześniej używany, wysłałem na niego wiadomość z linkiem
          potwierdzającym. Kliknij go, a potem zaloguj się.
        </p>
        <Link className="btn" href={returnToCheckout ? '/logowanie/?next=checkout' : '/logowanie/'}>Przejdź do logowania</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>Załóż konto</h1>
      <p className="hint">{returnToCheckout ? 'Po utworzeniu konta i zalogowaniu przekieruję Cię bezpośrednio do zakupu.' : 'Po zalogowaniu przeprowadzę Cię do zakupu dostępu.'}</p>
      {error && <div className="msg err" role="alert">{error}</div>}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="nickname">Pseudonim</label>
          <input id="nickname" type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} autoComplete="nickname" maxLength={30} required />
        </div>
        <div className="field">
          <label htmlFor="email">Adres e-mail</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Hasło (min. 8 znaków)</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </div>
        <label className="check">
          <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          <span>Mam ukończone 18 lat.</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>Akceptuję <Link href="/regulamin/" target="_blank">regulamin</Link> i potwierdzam zapoznanie się z <Link href="/polityka-prywatnosci/" target="_blank">polityką prywatności</Link>.</span>
        </label>
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Zakładam konto…' : 'Załóż konto'}</button>
      </form>
      <div className="auth-links">
        <Link href="/logowanie/">Masz już konto? Zaloguj się</Link>
      </div>
    </AuthShell>
  );
}
