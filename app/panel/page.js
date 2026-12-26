'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { effectiveAccessRows, hasActiveAccess } from '../../lib/access-control.mjs';

const dateKey = (date) => {
  const d = new Date(date);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
const mondayOf = (date) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const fmt = (d) => new Date(d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });
const weekRange = () => {
  const start = mondayOf(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start: dateKey(start), end: dateKey(end) };
};
const weekKey = (date) => dateKey(mondayOf(new Date(date)));
const greetingFor = (lastWorkout, nickname) => {
  const name = nickname || 'sportowcu';
  if (!lastWorkout) return { title: 'Witaj w Tren!uj, ' + name + '!', subtitle: 'Zacznij od pierwszego treningu.' };
  const days = Math.floor((Date.now() - new Date(lastWorkout).getTime()) / 86400000);
  if (days >= 21) return { title: 'Dobrze Cię widzieć, ' + name + '!', subtitle: 'Wróć spokojnie do treningów. Powodzenia!' };
  if (days >= 7) return { title: 'Witamy z powrotem, ' + name + '!', subtitle: 'Dobrze, że wracasz. Powodzenia na treningu!' };
  return { title: 'Cześć, ' + name + '!', subtitle: 'Co dziś trenujemy?' };
};
const streakFrom = (completed, target) => {
  const counts = new Map();
  completed.forEach(row => {
    const value = row.completed_at || row.started_at;
    if (!value) return;
    const key = weekKey(value);
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const current = mondayOf(new Date());
  const currentKey = dateKey(current);
  const start = (counts.get(currentKey) || 0) >= target ? current : new Date(current.getFullYear(), current.getMonth(), current.getDate() - 7);
  let streak = 0;
  for (let i = 0; i < 104; i++) {
    const key = dateKey(start);
    if ((counts.get(key) || 0) < target) break;
    streak++;
    start.setDate(start.getDate() - 7);
  }
  return streak;
};

export default function Panel() {
  const router = useRouter();
  const [state, setState] = useState({ loading: true });
  const [admin, setAdmin] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [dashboard, setDashboard] = useState(null);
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
        sb.from('profiles').select('nickname,training_level,onboarding_completed_at,active_plan_id').eq('id', user.id).maybeSingle(),
        sb.from('access_periods').select('starts_at, ends_at, source').eq('user_id', user.id).order('ends_at', { ascending: false }),
      ]);
      const effectiveAccess = effectiveAccessRows(access || []);
      const accessActive = !paymentCheckFailed && hasActiveAccess(access || []);
      if (!cancelled && (adminRow || accessActive) && !profile?.onboarding_completed_at) { router.replace('/start/'); return; }
      if (cancelled) return;

      setAdmin(!!adminRow);
      setState({ loading: false, email: user.email, nickname: profile?.nickname, trainingLevel: profile?.training_level || 'Początkujący', access: paymentCheckFailed ? null : (effectiveAccess.find(row => new Date(row.starts_at).getTime() <= Date.now() && new Date(row.ends_at).getTime() > Date.now()) || null) });

      // Fail closed: the dashboard itself is a paid area, not just its child pages.
      if (!adminRow && !accessActive) return;

      try {
        const today = dateKey(new Date());
        const { start, end } = weekRange();
        const [{ data: plans, error: plansError }, { data: weekRows, error: weekError }, { data: completedRows, error: completedError }, { data: upcomingRows, error: upcomingError }, { data: recentRows, error: recentError }] = await Promise.all([
          sb.from('plans').select('id,name').eq('published', true).order('sort_order'),
          sb.from('workouts').select('id,status,planned_for,completed_at,started_at,duration_seconds,plan_workout_id,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))').eq('user_id', user.id).or(`and(planned_for.gte.${start},planned_for.lt.${end}),and(completed_at.gte.${start}T00:00:00,completed_at.lt.${end}T00:00:00),and(started_at.gte.${start}T00:00:00,started_at.lt.${end}T00:00:00)`),
          sb.from('workouts').select('id,status,completed_at,started_at').eq('user_id', user.id).eq('status', 'completed').order('completed_at', { ascending: false }).limit(500),
          sb.from('workouts').select('id,status,planned_for,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))').eq('user_id', user.id).eq('status', 'planned').gte('planned_for', today).order('planned_for', { ascending: true }).limit(1),
          sb.from('workouts').select('id,status,completed_at,duration_seconds,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))').eq('user_id', user.id).eq('status', 'completed').order('completed_at', { ascending: false }).limit(1),
        ]);
        if (plansError || weekError || completedError || upcomingError || recentError) throw plansError || weekError || completedError || upcomingError || recentError;

        const planId = plans?.some(plan => plan.id === profile?.active_plan_id) ? profile.active_plan_id : (plans?.[0]?.id || null);
        const activePlan = plans?.find(plan => plan.id === planId) || null;
        let planWorkouts = [];
        if (planId) {
          const { data: units, error: unitsError } = await sb.from('plan_workouts').select('id,name,position,approx_minutes').eq('plan_id', planId).order('position');
          if (unitsError) throw unitsError;
          planWorkouts = units || [];
        }

        const completedThisWeek = (weekRows || []).filter(row => row.status === 'completed');
        const activity = Array.from({ length: 7 }, (_, index) => {
          const day = new Date(new Date(start + 'T12:00:00').getTime() + index * 86400000);
          const key = dateKey(day);
          return { key, label: day.toLocaleDateString('pl-PL', { weekday: 'short' }).replace('.', ''), completed: completedThisWeek.some(row => dateKey(row.completed_at || row.started_at) === key), today: key === today };
        });
        const lastWorkout = recentRows?.[0] || null;
        const nextWorkout = upcomingRows?.[0] || null;
        const target = activePlan ? Math.max(1, planWorkouts.length || 3) : null;
        if (!cancelled) setDashboard({
          activePlan, planWorkouts, completedThisWeek: completedThisWeek.length,
          weeklyTarget: target, activity, streak: streakFrom(completedRows || [], target),
          nextWorkout, lastWorkout, greeting: greetingFor(lastWorkout?.completed_at, profile?.nickname),
        });
      } catch (error) {
        if (!cancelled) setPaymentMessage(error.message || 'Nie udało się załadować podsumowania treningów.');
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
  const hasAccess = Boolean(access && new Date(access.ends_at) > new Date() && new Date(access.starts_at) <= new Date());
  const active = admin || hasAccess;

  if (!admin && !hasAccess) {
    return (
      <AuthShell wide>
        <main className="dashboard dashboard-home">
          <section className="dashboard-access-detail">
            <div>
              <h1>Dostęp do Tren!uj jest nieaktywny</h1>
              <p>{paymentMessage || 'Twoje uprawnienia zostały odebrane lub okres dostępu wygasł. Aby ponownie korzystać z treningów, aktywuj dostęp.'}</p>
            </div>
            <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp <span>→</span></a>
          </section>
          <section className="dashboard-quick-section">
            <h2>Twoje zapisane dane</h2>
            <div className="dashboard-quick-grid">
              <a className="dashboard-quick-link" href="/kalendarz/"><span>▦</span><div><strong>Kalendarz i historia</strong><small>Przeglądaj ukończone treningi i ich szczegóły</small></div><b>→</b></a>
              <a className="dashboard-quick-link" href="/postepy/"><span>↗</span><div><strong>Postępy i statystyki</strong><small>Sprawdzaj zapisane wyniki i rekordy</small></div><b>→</b></a>
            </div>
          </section>
          <footer className="dashboard-footer"><span>Tren!uj · Twój trening, Twoje tempo.</span><button className="btn ghost small" onClick={logout}>Wyloguj się</button></footer>
        </main>
      </AuthShell>
    );
  }

  const target = dashboard?.weeklyTarget || 3;
  const progress = Math.min(100, Math.round(((dashboard?.completedThisWeek || 0) / target) * 100));
  const next = dashboard?.nextWorkout;
  const last = dashboard?.lastWorkout;
  const quickLinks = [
    { href: '/kalendarz/', icon: '▦', title: 'Kalendarz', desc: 'Planuj i sprawdzaj treningi' },
    { href: '/technika/', icon: '◎', title: 'Biblioteka ćwiczeń', desc: 'Poznaj ćwiczenia i progresje' },
    { href: '/trening/', icon: '✦', title: 'Trening', desc: 'Rozpocznij lub wybierz plan' },
    { href: '/postepy/', icon: '↗', title: 'Postępy i cele', desc: 'Śledź wyniki i realizuj cele' },
    { href: '/ustawienia/', icon: '⚙', title: 'Ustawienia', desc: 'Zarządzaj kontem i preferencjami' },
  ];

  return (
    <AuthShell wide>
      <main className="dashboard dashboard-home">
        <header className="dashboard-welcome">
          <div>
            <h1>{dashboard?.greeting?.title || ('Cześć, ' + (state.nickname || 'sportowcu') + '!')}</h1>
            <p className="hint">{dashboard?.greeting?.subtitle || 'Co dziś trenujemy?'}</p>
            <p className="training-level-label"><span>{hasAccess ? 'Twoja ranga' : 'Status konta'}</span><strong>{hasAccess ? (state.trainingLevel || 'Początkujący') : admin ? 'Administrator' : 'Brak dostępu'}</strong></p>
          </div>
          <div className={'dashboard-access ' + (active ? 'is-active' : 'is-inactive')}>
            <span className="dashboard-access-indicator" aria-hidden="true">✓</span>
            <div><small>STATUS DOSTĘPU</small><strong>{active ? 'Aktywny' : 'Nieaktywny'}</strong></div>
          </div>
        </header>

        {dashboard && (
          <>
            <section className="dashboard-workout-card">
              <div className="dashboard-workout-top">
                <div className="dashboard-workout-icon">✦</div>
                <div className="dashboard-workout-copy">
                  <small>TWÓJ PLAN</small>
                  <h2>{dashboard.activePlan?.name || 'Wybierz plan treningowy'}</h2>
                  <p>{next ? <>Następny trening: <strong>{next.plan_workout?.name || 'Trening'}</strong> · {fmt(next.planned_for)}</> : 'Nie masz jeszcze zaplanowanego treningu.'}</p>
                </div>
              </div>
              <a className="btn dashboard-start-button" href="/trening/">{'Rozpocznij trening'} <span>→</span></a>
            </section>

            <section className="dashboard-stat-grid">
              <article className="dashboard-stat-card">
                <div className="dashboard-stat-icon">💪</div>
                <div><strong>{dashboard.completedThisWeek}{dashboard.weeklyTarget ? <small>/{target}</small> : null}</strong><span>Treningi w tym tygodniu</span></div>
                <div className="dashboard-progress-track"><i style={{ width: progress + '%' }} /></div>
              </article>
              <article className="dashboard-stat-card">
                <div className="dashboard-stat-icon">🔥</div>
                <div><strong>{dashboard.streak}</strong><span>{dashboard.streak === 1 ? 'Tydzień regularności' : 'Tygodnie regularności'}</span></div>
              </article>
            </section>

            <section className="dashboard-activity-card">
              <div className="dashboard-card-heading"><h2>Aktywność w tym tygodniu</h2><span>{dashboard.weeklyTarget ? dashboard.completedThisWeek + '/' + target : 'Ten tydzień'}</span></div>
              <div className="dashboard-week">
                {dashboard.activity.map(day => <div className="dashboard-week-day" key={day.key}>
                  <span className={'dashboard-week-mark' + (day.completed ? ' is-done' : '') + (day.today ? ' is-today' : '')}>{day.completed ? '✓' : ''}</span>
                  <small>{day.label}</small>
                </div>)}
              </div>
            </section>

            <section className="dashboard-detail-grid">
              <article className="dashboard-detail-card">
                <div className="dashboard-detail-icon">◎</div>
                <div><small>CEL TYGODNIOWY</small><strong>{dashboard.weeklyTarget ? dashboard.completedThisWeek + '/' + target + ' treningi' : 'Brak wybranego planu'}</strong>{dashboard.weeklyTarget ? <div className="dashboard-progress-track"><i style={{ width: progress + '%' }} /></div> : null}<p>{dashboard.weeklyTarget ? 'Cel na podstawie wybranego planu.' : 'Wybierz plan, aby ustalić cel tygodniowy.'}</p></div>
              </article>
              <article className="dashboard-detail-card">
                <div className="dashboard-detail-icon">◷</div>
                <div><small>OSTATNI TRENING</small><strong>{last ? (last.plan_workout?.name || 'Trening') : 'Jeszcze brak treningów'}</strong><p>{last ? fmt(last.completed_at) + ' · ' + Math.max(1, Math.round((last.duration_seconds || 0) / 60)) + ' min' : 'Twój pierwszy trening pojawi się tutaj.'}</p></div>
              </article>
            </section>
          </>
        )}

        <section className="dashboard-quick-section">
          <div className="dashboard-card-heading"><h2>Szybki dostęp</h2></div>
          <div className="dashboard-quick-grid">
            {quickLinks.map(item => <a key={item.title} href={item.href} className="dashboard-quick-link"><span>{item.icon}</span><div><strong>{item.title}</strong><small>{item.desc}</small></div><b>→</b></a>)}
          </div>
        </section>

        <section className="dashboard-access-detail">
          <div><h3>{active ? 'Masz pełny dostęp do Tren!uj' : 'Odblokuj wszystkie możliwości'}</h3><p>{active ? 'Możesz trenować, planować sesje, a ja zapiszę Twoje postępy.' : 'Uzyskaj dostęp na 365 dni. Jedna płatność, bez automatycznego odnawiania.'}</p></div>
          {admin ? <div className="dashboard-date"><small>STATUS DOSTĘPU</small><strong>Administrator</strong></div> : active ? <div className="dashboard-date"><small>DOSTĘP WAŻNY DO</small><strong>{fmt(access.ends_at)}</strong></div> : <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp <span>→</span></a>}
        </section>
        {access && <p className="dashboard-period-note">Okres dostępu: {fmt(access.starts_at)} – {fmt(access.ends_at)}</p>}
        {paymentMessage && <div className="msg err" role="status">{paymentMessage}</div>}
        <section className="dashboard-account">
          <div className="dashboard-account-icon">✦</div>
          <div className="dashboard-account-copy"><small>ZALOGOWANO JAKO</small><strong>{state.email}</strong></div>
          <div className="dashboard-account-period"><small>TWÓJ DOSTĘP</small><strong>{admin ? 'Dostęp administratora' : active ? 'Do ' + fmt(access.ends_at) : 'Brak aktywnego dostępu'}</strong></div>
        </section>

        <footer className="dashboard-footer"><span>Tren!uj · Twój trening, Twoje tempo.</span><button className="btn ghost small" onClick={logout}>Wyloguj się</button></footer>
      </main>
    </AuthShell>
  );
}
