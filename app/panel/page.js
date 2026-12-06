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
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sb = getSupabase();
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return router.replace('/logowanie/');

      const { data: adminRow } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
      let paymentCheckFailed = false;
      if (!adminRow) {
        const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
        if (syncError) paymentCheckFailed = true;
        if (!cancelled && syncError) setPaymentMessage('Nie udało się teraz potwierdzić płatności. Dostępne funkcje pozostaną zablokowane do czasu ponownej weryfikacji.');
      }

      const [{ data: profile }, { data: access }] = await Promise.all([
        sb.from('profiles').select('nickname,onboarding_completed_at').eq('id', user.id).maybeSingle(),
        sb.from('access_periods').select('starts_at, ends_at').eq('user_id', user.id).order('ends_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
      const accessActive = !paymentCheckFailed && access && new Date(access.starts_at).getTime() <= Date.now() && new Date(access.ends_at).getTime() > Date.now();
      if (!cancelled && (adminRow || accessActive) && !profile?.onboarding_completed_at) { router.replace('/start/'); return; }
      if (!cancelled) {
        setAdmin(!!adminRow);
        setState({ loading: false, email: user.email, nickname: profile?.nickname, access: paymentCheckFailed ? null : (access || null) });
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  async function logout() {
    await getSupabase().auth.signOut();
    router.push('/');
  }

  if (state.loading) return <AuthShell wide><p className="hint">Ładuję…</p></AuthShell>;

  const { access } = state;
  const active = access && new Date(access.ends_at) > new Date() && new Date(access.starts_at) <= new Date();

  const navItems = [
    { href: '/trening/', icon: '💪', watermark: '💪', title: 'Trening', desc: 'Poprowadzę Cię przez trening i zapiszę Twoje serie', action: 'Otwórz trening' },
    { href: '/kalendarz/', icon: '📅', watermark: '▦', title: 'Kalendarz', desc: 'Pomogę Ci zaplanować trening na wybrany dzień', action: 'Zaplanuj trening' },
    { href: '/postepy/', icon: '📈', watermark: '↗', title: 'Postępy i cele', desc: 'Pokażę Ci wyniki i realizację Twoich celów', action: 'Zobacz postępy' },
    { href: '/technika/', icon: '📚', watermark: '◎', title: 'Technika ćwiczeń', desc: 'Przygotowałem dla Ciebie bibliotekę ćwiczeń', action: 'Otwórz bibliotekę' },
    { href: '/ustawienia/', icon: '⚙️', watermark: '⚙', title: 'Ustawienia', desc: 'Tutaj ustawisz konto i powiadomienia', action: 'Ustawienia konta' },
  ];

  return (
    <AuthShell wide>
      <main className="dashboard">
        <header className="dashboard-welcome">
          <div>
            <span className="dashboard-kicker">TREN!UJ / TWOJA STREFA</span>
            <h1>Cześć, {state.nickname || 'sportowcu'}<span>!</span></h1>
            <p className="hint">Dobrze Cię widzieć. Co dziś razem zrobimy?</p>
          </div>
          <div className={'dashboard-access ' + (active ? 'is-active' : 'is-inactive')}>
            <span className="dashboard-access-dot" />
            <div><small>STATUS DOSTĘPU</small><strong>{active ? 'Aktywny' : 'Nieaktywny'}</strong></div>
          </div>
        </header>

        <section className="dashboard-account">
          <div className="dashboard-account-icon">✦</div>
          <div className="dashboard-account-copy"><small>ZALOGOWANO JAKO</small><strong>{state.email}</strong></div>
          <div className="dashboard-account-period"><small>TWÓJ DOSTĘP</small><strong>{active ? 'Do ' + fmt(access.ends_at) : 'Brak aktywnego dostępu'}</strong></div>
        </section>

        <div className="dashboard-section-title"><div><span className="dashboard-kicker">TWOJE MOŻLIWOŚCI</span><h2>Wybierz, od czego zaczynamy</h2></div></div>
        <section className="dashboard-grid">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className={'dashboard-tile' + (item.featured ? ' dashboard-tile-featured' : '')}>
              <span className="dashboard-tile-icon">{item.icon}</span>
              <span className="dashboard-tile-copy"><strong>{item.title}</strong><small>{item.desc}</small></span>
              <span className="dashboard-tile-action">{item.action} <b>→</b></span>
            </a>
          ))}
          {admin && <a href="/admin/" className="dashboard-tile"><span className="dashboard-tile-icon">⌘</span><span className="dashboard-tile-copy"><strong>Administracja</strong><small>Zarządzaj platformą, którą tworzę</small></span><span className="dashboard-tile-action">Panel administratora <b>→</b></span></a>}
        </section>

        <section className="dashboard-access-detail">
          <div><span className="dashboard-kicker">TWÓJ PLAN</span><h3>{active ? 'Masz pełny dostęp do Tren!uj' : 'Odblokuj wszystkie możliwości'}</h3><p>{active ? 'Możesz trenować, planować sesje, a ja zapiszę Twoje postępy.' : 'Uzyskaj dostęp na 365 dni. Jedna płatność, bez automatycznego odnawiania.'}</p></div>
          {active ? <div className="dashboard-date"><small>DOSTĘP WAŻNY DO</small><strong>{fmt(access.ends_at)}</strong></div> : <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp · 89 zł <span>→</span></a>}
        </section>
        {access && <p className="dashboard-period-note">Okres dostępu: {fmt(access.starts_at)} – {fmt(access.ends_at)}</p>}
        {paymentMessage && <div className="msg err" role="status">{paymentMessage}</div>}
        <footer className="dashboard-footer"><span>Tren!uj · Twój trening, Twoje tempo.</span><button className="btn ghost small" onClick={logout}>Wyloguj się</button></footer>
      </main>
    </AuthShell>
  );
}
