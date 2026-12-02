'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

const fmt = (d) => new Date(d).toLocaleDateString('pl-PL');

export default function Panel() {
  const router = useRouter();
  const [state, setState] = useState({ loading: true });
  const [admin, setAdmin] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || '';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sb = getSupabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return router.replace('/logowanie/');

      const [{ data: profile }, { data: access }, { data: adminRow }] = await Promise.all([
        sb.from('profiles').select('nickname').eq('id', user.id).maybeSingle(),
        sb.from('access_periods').select('starts_at, ends_at').eq('user_id', user.id).order('ends_at', { ascending: false }).limit(1).maybeSingle(),
        sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle(),
      ]);
      if (!cancelled) { setAdmin(!!adminRow); setState({ loading: false, email: user.email, nickname: profile?.nickname, access }); }
      if (!adminRow) {
        const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
        if (!cancelled && syncError) setPaymentMessage('Automatyczne potwierdzanie płatności wymaga jeszcze konfiguracji Ecomfly.');
        if (!cancelled && !syncError) {
          const { data: refreshed } = await sb.from('access_periods').select('starts_at, ends_at').eq('user_id', user.id).order('ends_at', { ascending: false }).limit(1).maybeSingle();
          if (refreshed) setState(current => ({ ...current, access: refreshed }));
        }
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  async function logout() {
    await getSupabase().auth.signOut();
    router.push('/');
  }

  if (state.loading) return <AuthShell><p className="hint">Ładuję…</p></AuthShell>;

  const { access } = state;
  const active = access && new Date(access.ends_at) > new Date() && new Date(access.starts_at) <= new Date();

  return (
    <AuthShell>
      <h1>Cześć, {state.nickname || 'sportowcu'}!</h1>
      <p className="hint">Witaj w Tren!uj. Tutaj sprawdzisz swój dostęp i przejdziesz do treningu.</p>
      <div className="panel-row"><span>E-mail</span><span>{state.email}</span></div>
      <div className="panel-row"><span>Trening</span><span><a href="/trening/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Otwórz trening →</a></span></div>
      <div className="panel-row"><span>Ustawienia</span><span><a href="/ustawienia/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Konto i powiadomienia →</a></span></div>
      <div className="panel-row"><span>Postępy i cele</span><span><a href="/postepy/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Otwórz cele →</a></span></div>
      <div className="panel-row"><span>Kalendarz</span><span><a href="/kalendarz/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Historia treningów →</a></span></div>
      <div className="panel-row"><span>Technika ćwiczeń</span><span><a href="/technika/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Biblioteka ćwiczeń →</a></span></div>
      <div className="panel-row"><span>Jedzenie i regeneracja</span><span><a href="/jedzenie-i-regeneracja/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Materiały →</a></span></div>
      {admin && <div className="panel-row"><span>Administracja</span><span><a href="/admin/" style={{ color: 'var(--pink-dark)', fontWeight: 700 }}>Otwórz panel administratora →</a></span></div>}
      <div className="panel-row">
        <span>Dostęp</span>
        <span>{active ? `aktywny do ${fmt(access.ends_at)}` : 'brak aktywnego dostępu'}</span>
      </div>
      {access && (
        <div className="panel-row"><span>Okres dostępu</span><span>{fmt(access.starts_at)} – {fmt(access.ends_at)}</span></div>
      )}
      {!active && <div className="panel-purchase"><strong>Odblokuj pełny dostęp do Tren!uj</strong><p>89 zł za 365 dni. Jednorazowa płatność, bez automatycznego odnawiania.</p>{checkoutUrl ? <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp</a> : <p className="hint">Płatność online jest w trakcie konfiguracji.</p>}</div>}
      {paymentMessage && <div className="msg err" role="status">{paymentMessage}</div>}
      <div className="auth-links">
        <button className="btn ghost" onClick={logout} style={{ marginTop: 8 }}>Wyloguj się</button>
      </div>
    </AuthShell>
  );
}
