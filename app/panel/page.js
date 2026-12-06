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
    { href: '/trening/', icon: '💪', watermark: 'dumbbell', title: 'Trening', desc: 'Zacznij trening', action: 'Otwórz trening' },
    { href: '/kalendarz/', icon: '📅', watermark: 'calendar', title: 'Kalendarz', desc: 'Zaplanuj trening', action: 'Otwórz kalendarz' },
    { href: '/postepy/', icon: '📈', watermark: 'chart', title: 'Postępy', desc: 'Sprawdź swoje wyniki', action: 'Zobacz postępy' },
    { href: '/technika/', icon: '📚', watermark: 'book', title: 'Technika ćwiczeń', desc: 'Instrukcje i poprawna technika', action: 'Otwórz bibliotekę' },
    { href: '/ustawienia/', icon: '⚙️', watermark: 'gear', title: 'Ustawienia', desc: 'Konto i preferencje', action: 'Ustawienia konta' },
  ];

  return (
    <AuthShell wide>
      <main className="dashboard">
        <div className="dashboard-hero-photo"><img src="/tren-user-photo.webp" alt="Tren!uj" fetchPriority="high" /></div>
        <header className="dashboard-welcome">
          <div>
            
            <h1>Cześć, {state.nickname || 'sportowcu'}<span>!</span></h1>
            <p className="hint">Co dziś robisz?</p>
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

        <div className="dashboard-section-title"><div><h2>Wybierz, od czego zaczynamy</h2></div></div>
        <section className="dashboard-grid">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className={'dashboard-tile' + (item.featured ? ' dashboard-tile-featured' : '')}>
              <svg className="dashboard-tile-watermark" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                {item.watermark === 'dumbbell' && <g><path d="M22 39v22M32 31v38M68 31v38M78 39v22M32 50h36" /></g>}
                {item.watermark === 'calendar' && <g><rect x="17" y="23" width="66" height="62" rx="8" /><path d="M17 42h66M34 15v17M66 15v17M32 55h8M48 55h8M64 55h5M32 69h8M48 69h8M64 69h5" /></g>}
                {item.watermark === 'chart' && <g><path d="M18 80V20M18 80h68M28 66l18-18 14 8 24-31" /><path d="M68 25h16v16" /></g>}
                {item.watermark === 'book' && <g><path d="M50 28C38 17 24 18 13 23v58c13-5 25-4 37 7 12-11 24-12 37-7V23C76 18 62 17 50 28Z" /><path d="M50 28v60" /></g>}
                {item.watermark === 'gear' && <g><path d="M42 13h16l3 10 9 4 9-5 11 11-5 9 4 9 10 3v16l-10 3-4 9 5 9-11 11-9-5-9 4-3 10H42l-3-10-9-4-9 5-11-11 5-9-4-9-10-3V57l10-3 4-9-5-9 11-11 9 5 9-4Z" transform="translate(0 -5) scale(.9)" /><circle cx="50" cy="50" r="13" /></g>}
              </svg>
              <span className="dashboard-tile-icon">{item.icon}</span>
              <span className="dashboard-tile-copy"><strong>{item.title}</strong><small>{item.desc}</small></span>
              <span className="dashboard-tile-action">{item.action} <b>→</b></span>
            </a>
          ))}
          {admin && <a href="/admin/" className="dashboard-tile"><span className="dashboard-tile-icon">⌘</span><span className="dashboard-tile-copy"><strong>Administracja</strong><small>Zarządzaj platformą, którą tworzę</small></span><span className="dashboard-tile-action">Panel administratora <b>→</b></span></a>}
        </section>

        <section className="dashboard-access-detail">
          <div><h3>{active ? 'Masz pełny dostęp do Tren!uj' : 'Odblokuj wszystkie możliwości'}</h3><p>{active ? 'Możesz trenować, planować sesje, a ja zapiszę Twoje postępy.' : 'Uzyskaj dostęp na 365 dni. Jedna płatność, bez automatycznego odnawiania.'}</p></div>
          {active ? <div className="dashboard-date"><small>DOSTĘP WAŻNY DO</small><strong>{fmt(access.ends_at)}</strong></div> : <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp · 89 zł <span>→</span></a>}
        </section>
        {access && <p className="dashboard-period-note">Okres dostępu: {fmt(access.starts_at)} – {fmt(access.ends_at)}</p>}
        {paymentMessage && <div className="msg err" role="status">{paymentMessage}</div>}
        <footer className="dashboard-footer"><span>Tren!uj · Twój trening, Twoje tempo.</span><button className="btn ghost small" onClick={logout}>Wyloguj się</button></footer>
      </main>
    </AuthShell>
  );
}
