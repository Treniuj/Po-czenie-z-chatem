'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

const fmt = (d) => new Date(d).toLocaleDateString('pl-PL');

function DashboardIcon({ name }) {
  const paths = {
    workout: <><path d="M6.5 6.5v11M3 9v6m17-8v10m-3.5-11v11M6.5 12h11" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h2m4 0h2m-8 3h2" /></>,
    progress: <><path d="M3 3v18h18M7 14l4-4 3 3 6-7" /><path d="M16 6h4v4" /></>,
    library: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20M8 7h8" /></>,
    settings: <><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" /></>,
    admin: <><path d="M12 3 20 6v5c0 5-3.4 8.2-8 10-4.6-1.8-8-5-8-10V6z" /><path d="m9 12 2 2 4-4" /></>,
    account: <><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" /></>
  };
  return <svg className="dashboard-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.workout}</svg>;
}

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
        sb.from('profiles').select('nickname').eq('id', user.id).maybeSingle(),
        sb.from('access_periods').select('starts_at, ends_at').eq('user_id', user.id).order('ends_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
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
    { href: '/trening/', icon: 'workout', title: 'Trening', desc: 'Rozpocznij ćwiczenia i zapisuj serie', action: 'Otwórz trening', featured: true },
    { href: '/kalendarz/', icon: 'calendar', title: 'Kalendarz', desc: 'Zaplanuj trening na wybrany dzień', action: 'Zaplanuj trening' },
    { href: '/postepy/', icon: 'progress', title: 'Postępy i cele', desc: 'Sprawdzaj swoje wyniki i realizację celów', action: 'Zobacz postępy' },
    { href: '/technika/', icon: 'library', title: 'Technika ćwiczeń', desc: 'Przejrzyj bibliotekę ćwiczeń', action: 'Otwórz bibliotekę' },
    { href: '/ustawienia/', icon: 'settings', title: 'Ustawienia', desc: 'Zarządzaj kontem i powiadomieniami', action: 'Ustawienia konta' },
  ];

  return (
    <AuthShell wide>
      <main className="dashboard dashboard-apple">
        <header className="dashboard-welcome">
          <div>
            <span className="dashboard-kicker">TREN!UJ / TWOJA STREFA</span>
            <h1>Cześć, {state.nickname || 'sportowcu'}<span>!</span></h1>
            <p className="hint">Dobrze Cię widzieć. Na co dziś masz ochotę?</p>
          </div>
          <div className={'dashboard-access ' + (active ? 'is-active' : 'is-inactive')}>
            <span className="dashboard-access-dot" />
            <div><small>STATUS DOSTĘPU</small><strong>{active ? 'Aktywny' : 'Nieaktywny'}</strong></div>
          </div>
        </header>

        <section className="dashboard-account">
          <div className="dashboard-account-icon"><DashboardIcon name="account" /></div>
          <div className="dashboard-account-copy"><small>ZALOGOWANO JAKO</small><strong>{state.email}</strong></div>
          <div className="dashboard-account-period"><small>TWÓJ DOSTĘP</small><strong>{active ? 'Do ' + fmt(access.ends_at) : 'Brak aktywnego dostępu'}</strong></div>
        </section>

        <section className="dashboard-hero">
          <div className="dashboard-hero-copy">
            <span className="dashboard-kicker">TWÓJ RYTM. TWOJE ZASADY.</span>
            <h2>Małe kroki.<br/><span>Wielki progres.</span></h2>
            <p>Wróć do treningu, zaplanuj kolejną sesję i obserwuj, jak budujesz regularność.</p>
            <a className="dashboard-hero-cta" href="/trening/">Rozpocznij trening <span aria-hidden="true">↗</span></a>
          </div>
          <div className="dashboard-rings" aria-hidden="true">
            <span className="dashboard-ring dashboard-ring-one"></span>
            <span className="dashboard-ring dashboard-ring-two"></span>
            <span className="dashboard-ring dashboard-ring-three"></span>
            <div className="dashboard-ring-center"><DashboardIcon name="workout" /><small>RUSZAJ<br/>W SWOIM<br/>TEMPIE</small></div>
          </div>
        </section>

        <div className="dashboard-section-title"><div><span className="dashboard-kicker">WSZYSTKO W JEDNYM MIEJSCU</span><h2>Twoja przestrzeń</h2></div></div>
        <section className="dashboard-grid">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className={'dashboard-tile' + (item.featured ? ' dashboard-tile-featured' : '')}>
              <span className="dashboard-tile-icon"><DashboardIcon name={item.icon} /></span>
              <span className="dashboard-tile-copy"><strong>{item.title}</strong><small>{item.desc}</small></span>
              <span className="dashboard-tile-action">{item.action} <b>→</b></span>
            </a>
          ))}
          {admin && <a href="/admin/" className="dashboard-tile"><span className="dashboard-tile-icon"><DashboardIcon name="admin" /></span><span className="dashboard-tile-copy"><strong>Administracja</strong><small>Zarządzaj platformą Tren!uj</small></span><span className="dashboard-tile-action">Panel administratora <b>→</b></span></a>}
        </section>

        <section className="dashboard-access-detail">
          <div><span className="dashboard-kicker">TWÓJ PLAN</span><h3>{active ? 'Masz pełny dostęp do Tren!uj' : 'Odblokuj wszystkie możliwości'}</h3><p>{active ? 'Możesz korzystać z treningów, planować sesje i zapisywać postępy.' : 'Uzyskaj dostęp na 365 dni. Jedna płatność, bez automatycznego odnawiania.'}</p></div>
          {active ? <div className="dashboard-date"><small>DOSTĘP WAŻNY DO</small><strong>{fmt(access.ends_at)}</strong></div> : <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp · 89 zł <span>→</span></a>}
        </section>
        {access && <p className="dashboard-period-note">Okres dostępu: {fmt(access.starts_at)} – {fmt(access.ends_at)}</p>}
        {paymentMessage && <div className="msg err" role="status">{paymentMessage}</div>}
        <footer className="dashboard-footer"><span>Tren!uj · Twój trening, Twoje tempo.</span><button className="btn ghost small" onClick={logout}>Wyloguj się</button></footer>
      </main>
    </AuthShell>
  );
}
