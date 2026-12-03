'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

const fmt = (d) => new Date(d).toLocaleDateString('pl-PL');
const localDateKey = (d) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');

export default function Panel() {
  const router = useRouter();
  const [state, setState] = useState({ loading: true });
  const [admin, setAdmin] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [startRecommendation, setStartRecommendation] = useState(null);
  const [startWorkoutId, setStartWorkoutId] = useState('');
  const [startDuration, setStartDuration] = useState('60');
  const [startMode, setStartMode] = useState('standard');
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || '';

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
        sb.from('profiles').select('nickname, active_plan_id').eq('id', user.id).maybeSingle(),
        sb.from('access_periods').select('starts_at, ends_at').eq('user_id', user.id).order('ends_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (!cancelled) {
        setAdmin(!!adminRow);
        
setState({ loading: false, email: user.email, nickname: profile?.nickname, access: paymentCheckFailed ? null : (access || null) });
        try {
          const [{ data: plans }, { data: completedRows }, { data: plannedRows }] = await Promise.all([
            sb.from('plans').select('id,name').eq('published', true).order('sort_order'),
            sb.from('workouts').select('completed_at,plan_workout:plan_workouts(id,name,position,plan_id)').eq('user_id', user.id).eq('status', 'completed').order('completed_at', { ascending: false }).limit(20),
            sb.from('workouts').select('id,plan_workout_id,planned_for,plan_workout:plan_workouts(id,name,position,plan_id)').eq('user_id', user.id).eq('status', 'planned').eq('planned_for', localDateKey(new Date())).order('created_at', { ascending: false }).limit(1),
          ]);
          const planId = plans?.some(x => x.id === profile?.active_plan_id) ? profile.active_plan_id : plans?.[0]?.id;
          const { data: units } = planId ? await sb.from('plan_workouts').select('id,name,position,approx_minutes,plan_id').eq('plan_id', planId).order('position') : { data: [] };
          const todayPlan = plannedRows?.find(x => x.plan_workout?.plan_id === planId) || null;
          const lastDone = completedRows?.find(x => x.plan_workout?.plan_id === planId)?.plan_workout;
          const nextUnit = lastDone && units?.length ? (units.find(x => x.position > lastDone.position) || units[0]) : (units?.[0] || null);
          const recommended = todayPlan?.plan_workout || nextUnit || units?.[0] || null;
          if (!cancelled) { setStartRecommendation(recommended ? { workoutId: recommended.id, plannedRecordId: todayPlan?.id || '', name: recommended.name, duration: recommended.approx_minutes || 60, reason: todayPlan ? 'Zaplanowany przez Ciebie na dziś' : lastDone ? 'Kolejny trening w Twoim planie' : 'Pierwszy trening z wybranego planu', options: units || [] } : null); setStartWorkoutId(recommended?.id || ''); }
        } catch (recommendationError) { console.warn('Nie udało się przygotować rekomendacji treningu:', recommendationError); }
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

  const navItems = [
    { href: '/trening/', icon: '▶', title: 'Trening', desc: 'Rozpocznij ćwiczenia i zapisuj serie', action: 'Otwórz trening', featured: true },
    { href: '/kalendarz/', icon: '▦', title: 'Kalendarz', desc: 'Zaplanuj trening na wybrany dzień', action: 'Zaplanuj trening' },
    { href: '/postepy/', icon: '↗', title: 'Postępy i cele', desc: 'Sprawdzaj swoje wyniki i realizację celów', action: 'Zobacz postępy' },
    { href: '/technika/', icon: '◎', title: 'Technika ćwiczeń', desc: 'Przejrzyj bibliotekę ćwiczeń', action: 'Otwórz bibliotekę' },
    { href: '/ustawienia/', icon: '⚙', title: 'Ustawienia', desc: 'Zarządzaj kontem i powiadomieniami', action: 'Ustawienia konta' },
  ];

  return (
    <AuthShell>
      <main className="dashboard">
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
          <div className="dashboard-account-icon">✦</div>
          <div className="dashboard-account-copy"><small>ZALOGOWANO JAKO</small><strong>{state.email}</strong></div>
          <div className="dashboard-account-period"><small>TWÓJ DOSTĘP</small><strong>{active ? 'Do ' + fmt(access.ends_at) : 'Brak aktywnego dostępu'}</strong></div>
        </section>

        <div className="dashboard-section-title"><div><span className="dashboard-kicker">TWOJE MOŻLIWOŚCI</span><h2>Wybierz, co robimy</h2></div></div>
        <section className="dashboard-grid">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} onClick={item.featured ? (event) => { event.preventDefault(); setStartModalOpen(true); } : undefined} className={'dashboard-tile' + (item.featured ? ' dashboard-tile-featured' : '')}>
              <span className="dashboard-tile-icon">{item.icon}</span>
              <span className="dashboard-tile-copy"><strong>{item.title}</strong><small>{item.desc}</small></span>
              <span className="dashboard-tile-action">{item.action} <b>→</b></span>
            </a>
          ))}
          {admin && <a href="/admin/" className="dashboard-tile"><span className="dashboard-tile-icon">⌘</span><span className="dashboard-tile-copy"><strong>Administracja</strong><small>Zarządzaj platformą Tren!uj</small></span><span className="dashboard-tile-action">Panel administratora <b>→</b></span></a>}
        </section>

        <section className="dashboard-access-detail">
          <div><span className="dashboard-kicker">TWÓJ PLAN</span><h3>{active ? 'Masz pełny dostęp do Tren!uj' : 'Odblokuj wszystkie możliwości'}</h3><p>{active ? 'Możesz korzystać z treningów, planować sesje i zapisywać postępy.' : 'Uzyskaj dostęp na 365 dni. Jedna płatność, bez automatycznego odnawiania.'}</p></div>
          {active ? <div className="dashboard-date"><small>DOSTĘP WAŻNY DO</small><strong>{fmt(access.ends_at)}</strong></div> : checkoutUrl ? <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp <span>→</span></a> : <p className="hint">Link do płatności jest chwilowo niedostępny.</p>}
        </section>
        {access && <p className="dashboard-period-note">Okres dostępu: {fmt(access.starts_at)} – {fmt(access.ends_at)}</p>}
        {paymentMessage && <div className="msg err" role="status">{paymentMessage}</div>}

        {startModalOpen && (
          <div className="start-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setStartModalOpen(false); }}>
            <section className="start-modal" role="dialog" aria-modal="true" aria-labelledby="start-modal-title">
              <button className="start-modal-close" type="button" aria-label="Zamknij" onClick={() => setStartModalOpen(false)}>×</button>
              <span className="dashboard-kicker">TREN!UJ / CZAS NA RUCH</span>
              <h2 id="start-modal-title">Jaki trening robimy?</h2>
              <p className="hint">Podpowiadamy na podstawie Twojego kalendarza i ostatnich treningów. Ostateczna decyzja należy do Ciebie.</p>
              {startRecommendation ? <><div className="start-recommendation"><span><small>{startRecommendation.reason}</small><strong>{startRecommendation.name}</strong><em>Rekomendowany trening · {startRecommendation.duration} min</em></span><b>Propozycja</b></div><label className="start-modal-label" htmlFor="start-workout-choice">Możesz wybrać inną jednostkę</label><select id="start-workout-choice" className="start-modal-select" value={startWorkoutId} onChange={event => setStartWorkoutId(event.target.value)}>{startRecommendation.options.map(item => <option key={item.id} value={item.id}>{item.name} · {item.approx_minutes || '—'} min</option>)}</select></> : <p className="msg">Nie znaleźliśmy jeszcze treningu w kalendarzu ani historii. Wybierz jednostkę na stronie treningu.</p>}
              <label className="start-modal-label">Ile masz czasu?</label>
              <div className="start-modal-options">{['30','60','90'].map(value => <button key={value} type="button" className={startDuration === value ? 'selected' : ''} onClick={() => setStartDuration(value)}>{value} min</button>)}</div>
              <label className="start-modal-label">Rodzaj treningu</label>
              <div className="start-modal-modes">
                <button type="button" className={startMode === 'standard' ? 'selected' : ''} onClick={() => setStartMode('standard')}><strong>Standardowy</strong><small>Domyślny · serie po kolei</small></button>
                <button type="button" className={startMode === 'circuit' ? 'selected' : ''} onClick={() => setStartMode('circuit')}><strong>Obwodowy</strong><small>Ćwiczenia w obwodach</small></button>
              </div>
              <button className="btn start-modal-submit" type="button" onClick={() => { const params = new URLSearchParams({duration:startDuration,mode:startMode}); if (startWorkoutId) params.set('workoutId',startWorkoutId); if (startRecommendation?.plannedRecordId && startWorkoutId === startRecommendation.workoutId) params.set('plannedRecordId',startRecommendation.plannedRecordId); router.push('/trening/?' + params.toString()); }}>Rozpocznij trening <span>→</span></button>
              <p className="start-modal-footnote">Możesz zmienić proponowaną jednostkę przed rozpoczęciem na ekranie treningu.</p>
            </section>
          </div>
        )}
        <footer className="dashboard-footer"><span>Tren!uj · Twój trening, Twoje tempo.</span><button className="btn ghost small" onClick={logout}>Wyloguj się</button></footer>
      </main>
    </AuthShell>
  );
}
