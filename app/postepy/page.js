'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { getGoalPageRange, hasNextPage } from '../../lib/tracking-pagination.mjs';
import { buildTrainingJourney } from '../../lib/training-goal-progress.mjs';
import { hasActiveAccess } from '../../lib/access-control.mjs';


const PAGE_SIZE = 20;
const WORKOUT_PAGE_SIZE = 500;

function localDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function mondayOf(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
}
function formatDuration(seconds) {
  const minutes = Math.round((Number(seconds) || 0) / 60);
  if (!minutes) return '0 min';
  const hours = Math.floor(minutes / 60);
  return hours ? hours + ' godz. ' + (minutes % 60 ? minutes % 60 + ' min' : '') : minutes + ' min';
}
function formatShortDate(value) {
  return new Date(value).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
}
function formatValue(value, unit) {
  return (Number(value) || 0) + (unit === 'seconds' ? ' s' : ' powt.');
}

export default function PostepyPage() {
  const router = useRouter();
  const [openProgressSection, setOpenProgressSection] = useState(null);
  const sb = useMemo(() => getSupabase(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [goals, setGoals] = useState([]);
  const [goalsHasMore, setGoalsHasMore] = useState(false);
  const [loadingMoreGoals, setLoadingMoreGoals] = useState(false);
  const [exercises, setExercises] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [workoutSets, setWorkoutSets] = useState([]);
  const [profileProgressions, setProfileProgressions] = useState({});
  const [savingProgression, setSavingProgression] = useState('');
  const [baseline, setBaseline] = useState({ pullup: null, pushup: null, testedAt: null });
  const [trendExerciseId, setTrendExerciseId] = useState('');
  const [exerciseId, setExerciseId] = useState('');
  const [target, setTarget] = useState(15);
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

  async function load() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) return router.replace('/logowanie/');
    const { data: adminRow, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (adminError) throw adminError;
    let accessActive = Boolean(adminRow);
    if (!adminRow) {
      const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
      if (!syncError) {
        const { data: accessRows, error: accessError } = await sb.from('access_periods').select('starts_at, ends_at, source').eq('user_id', session.user.id).order('ends_at', { ascending: false });
        if (accessError) throw accessError;
        accessActive = hasActiveAccess(accessRows, Date.now());
      } else {
        accessActive = false;
      }
    }
    setHasAccess(accessActive);

    const [{ data: goalRows, error: goalError }, { data: exerciseRows, error: exerciseError }, { data: profileRow, error: profileError }] = await Promise.all([
      sb.from('goals').select('id, target_reps, achieved_at, created_at, due_date, exercise:exercises(id,name,target_unit)').eq('user_id', session.user.id).order('created_at', { ascending: false }).range(0, PAGE_SIZE - 1),
      accessActive ? sb.from('exercises').select('id,name,target_unit,reps_max').eq('published', true).order('name') : Promise.resolve({data:[],error:null}),
      sb.from('profiles').select('progression_pullup_id,progression_pushup_id,baseline_pullup_reps,baseline_pushup_reps,baseline_tested_at').eq('id', session.user.id).maybeSingle()
    ]);
    if (goalError || exerciseError || profileError) throw goalError || exerciseError || profileError;

    // Pobieraj historię stronami, aby statystyki nie kończyły się na ostatnich kilku treningach.
    const allWorkouts = [];
    let from = 0;
    while (true) {
      const { data, error: workoutsError } = await sb.from('workouts')
        .select('id, plan_workout_id, completed_at, started_at, duration_seconds, plan_workout:plan_workouts(name)')
        .eq('user_id', session.user.id)
        .eq('status', 'completed')
        .not('completed_at', 'is', null)
        .order('completed_at', { ascending: true })
        .range(from, from + WORKOUT_PAGE_SIZE - 1);
      if (workoutsError) throw workoutsError;
      allWorkouts.push(...(data || []));
      if (!data || data.length < WORKOUT_PAGE_SIZE) break;
      from += WORKOUT_PAGE_SIZE;
    }

    const allSets = [];
    for (let i = 0; i < allWorkouts.length; i += 100) {
      const ids = allWorkouts.slice(i, i + 100).map(item => item.id);
      if (!ids.length) continue;
      const { data, error: setsError } = await sb.from('workout_sets')
        .select('workout_id, exercise_id, reps, value_unit, exercise:exercises(id,name,target_unit,reps_max)')
        .in('workout_id', ids);
      if (setsError) throw setsError;
      allSets.push(...(data || []));
    }

    setGoals(goalRows || []);
    setGoalsHasMore(hasNextPage(goalRows || [], PAGE_SIZE));
    setExercises(exerciseRows || []);
    setWorkouts(allWorkouts);
    setWorkoutSets(allSets);
    setProfileProgressions({ pullup: profileRow?.progression_pullup_id || '', pushup: profileRow?.progression_pushup_id || '' });
    if (!exerciseId && exerciseRows?.length) setExerciseId(exerciseRows[0].id);
    if (!trendExerciseId && allSets.length) setTrendExerciseId(allSets[0].exercise_id);
    setLoading(false);
  }

  useEffect(() => {
    let cancelled = false;
    load().catch(e => { if (!cancelled) { setError(e.message || 'Nie udało się pobrać postępów.'); setLoading(false); } });
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    const now = new Date();
    const workoutById = new Map(workouts.map(item => [item.id, item]));
    const totalDuration = workouts.reduce((sum, item) => sum + (Number(item.duration_seconds) || 0), 0);
    const todayKey = localDateKey(now);
    const trainingDays = new Set(workouts.map(item => localDateKey(item.completed_at)));
    let streakCursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!trainingDays.has(todayKey)) streakCursor.setDate(streakCursor.getDate() - 1);
    let streak = 0;
    while (trainingDays.has(localDateKey(streakCursor))) {
      streak += 1;
      streakCursor.setDate(streakCursor.getDate() - 1);
    }

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    const previousMonthComparableEnd = new Date(previousMonthStart);
    previousMonthComparableEnd.setDate(Math.min(now.getDate(), previousMonthDays) + 1);
    const currentMonthCount = workouts.filter(item => new Date(item.completed_at) >= monthStart).length;
    const previousMonthCount = workouts.filter(item => {
      const date = new Date(item.completed_at);
      return date >= previousMonthStart && date < previousMonthComparableEnd;
    }).length;

    const firstWeek = mondayOf(now);
    firstWeek.setDate(firstWeek.getDate() - 7 * 7);
    const weeks = Array.from({ length: 8 }, (_, index) => {
      const start = new Date(firstWeek);
      start.setDate(start.getDate() + index * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const count = workouts.filter(item => {
        const date = new Date(item.completed_at);
        return date >= start && date < end;
      }).length;
      return { label: start.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }), count, current: index === 7 };
    });
    const maxWeekCount = Math.max(1, ...weeks.map(week => week.count));

    const recordsMap = new Map();
    workoutSets.forEach(item => {
      const workout = workoutById.get(item.workout_id);
      if (!workout || !item.exercise_id || Number(item.reps) <= 0) return;
      const unit = item.value_unit || item.exercise?.target_unit || 'reps';
      const key = item.exercise_id + ':' + unit;
      const current = recordsMap.get(key) || {
        exerciseId: item.exercise_id,
        name: item.exercise?.name || 'Ćwiczenie',
        unit,
        best: 0,
        workoutCount: new Set(),
      };
      current.best = Math.max(current.best, Number(item.reps) || 0);
      current.workoutCount.add(item.workout_id);
      recordsMap.set(key, current);
    });
    const records = Array.from(recordsMap.values())
      .map(item => ({ ...item, workoutCount: item.workoutCount.size }))
      .sort((a, b) => b.best - a.best);

    const bestByExercise = {};
    records.forEach(item => {
      const current = bestByExercise[item.exerciseId] || 0;
      bestByExercise[item.exerciseId] = Math.max(current, item.best);
    });

    const historyByWorkout = new Map();
    workoutSets.forEach(item => {
      if (item.exercise_id !== trendExerciseId || Number(item.reps) <= 0) return;
      const workout = workoutById.get(item.workout_id);
      if (!workout) return;
      const current = historyByWorkout.get(item.workout_id) || { date: workout.completed_at, value: 0 };
      current.value = Math.max(current.value, Number(item.reps) || 0);
      historyByWorkout.set(item.workout_id, current);
    });
    const trend = Array.from(historyByWorkout.values()).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-8);

    const milestones = [1, 5, 10, 25, 50, 100].map(value => ({
      value,
      reached: workouts.length >= value,
      progress: Math.min(100, workouts.length / value * 100),
    }));
    return {
      total: workouts.length, totalDuration, streak, currentMonthCount, previousMonthCount,
      weeks, maxWeekCount, records, bestByExercise, trend, milestones,
    };
  }, [workouts, workoutSets, trendExerciseId]);

  const trendExercise = exercises.find(item => item.id === trendExerciseId) || workoutSets.find(item => item.exercise_id === trendExerciseId)?.exercise;
  const pullupJourney = useMemo(() => buildTrainingJourney('pullup', workoutSets, exercises, profileProgressions.pullup), [workoutSets, exercises, profileProgressions.pullup]);
  const pushupJourney = useMemo(() => buildTrainingJourney('pushup', workoutSets, exercises, profileProgressions.pushup), [workoutSets, exercises, profileProgressions.pushup]);

  const activeGoals = goals.filter(goal => !goal.achieved_at);
  const achievedGoals = goals.filter(goal => goal.achieved_at);

  async function loadMoreGoals() {
    if (loadingMoreGoals || !goalsHasMore) return;
    setLoadingMoreGoals(true);
    setError('');
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.user) return router.replace('/logowanie/');
      const { from, to } = getGoalPageRange(goals.length, PAGE_SIZE);
      const { data, error: queryError } = await sb.from('goals')
        .select('id, target_reps, achieved_at, created_at, due_date, exercise:exercises(id,name,target_unit)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .range(from, to);
      if (queryError) throw queryError;
      setGoals(current => [...current, ...(data || [])]);
      setGoalsHasMore(hasNextPage(data || [], PAGE_SIZE));
    } catch (e) {
      setError(e.message || 'Nie udało się pobrać starszych celów.');
    } finally {
      setLoadingMoreGoals(false);
    }
  }

  async function addGoal(e) {
    e.preventDefault();
    if (!hasAccess) return;
    setSaving(true);
    setError('');
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.user) return router.replace('/logowanie/');
      const { error: insertError } = await sb.from('goals').insert({
        user_id: session.user.id,
        exercise_id: exerciseId,
        target_reps: Number(target),
        due_date: dueDate || null,
      });
      if (insertError) throw insertError;
      await load();
      setDueDate('');
    } catch (e) {
      setError(e.message || 'Nie udało się zapisać celu.');
    } finally {
      setSaving(false);
    }
  }

  async function completeGoal(id) {
    if (!hasAccess) return;
    const { error: updateError } = await sb.from('goals').update({ achieved_at: new Date().toISOString() }).eq('id', id);
    if (updateError) setError(updateError.message); else await load();
  }

  async function removeGoal(id) {
    if (!hasAccess) return;
    const { error: deleteError } = await sb.from('goals').delete().eq('id', id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  async function changeProgression(kind, exerciseId) {
    if (!hasAccess) return;
    const column = kind === 'pullup' ? 'progression_pullup_id' : 'progression_pushup_id';
    setSavingProgression(kind);
    setError('');
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.user) return router.replace('/logowanie/');
      const { error: updateError } = await sb.from('profiles')
        .update({ [column]: exerciseId })
        .eq('id', session.user.id);
      if (updateError) throw updateError;
      setProfileProgressions(current => ({ ...current, [kind]: exerciseId }));
    } catch (e) {
      setError(e.message || 'Nie udało się zmienić wariantu ćwiczenia.');
    } finally {
      setSavingProgression('');
    }
  }

  if (locked) return <AuthShell wide><section className="training-card"><h1>Postępy i cele są zablokowane</h1><p className="hint">Udostępniam Ci zapisywanie celów i śledzenie postępów po wykupieniu dostępu. Po zakupie użyj tego samego adresu e-mail, co przy logowaniu, i odśwież tę stronę.</p>{checkoutUrl ? <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp, 89 zł / 365 dni</a> : <p className="hint">Link do płatności jest chwilowo niedostępny.</p>}<p><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;

  return (
    <AuthShell wide>
      <main className="progress-page">
        <div className="progress-page-head">
          <div>
            
            <h1>Twoje postępy</h1>
            <p className="hint">Każdy trening zostawia ślad. Zobacz, jak konsekwentnie budujesz formę.</p>
          </div>
          <Link className="btn ghost small" href="/panel/">Wróć do panelu →</Link>
        </div>

        {!hasAccess&&<div className="dashboard-access-detail"><div><h3>Dostęp do treningów jest nieaktywny</h3><p>Twoje wyniki, statystyki i cele pozostają dostępne do przeglądania. Zapisywanie zmian i nowe funkcje treningowe są zablokowane.</p></div><Link className="btn ghost small" href="/kalendarz/">Otwórz kalendarz →</Link></div>}{error && <div className="msg err" role="alert">{error}</div>}
        {loading ? <p className="hint">Ładuję Twoje wyniki…</p> : <>
          <section className="progress-overview">
            <div className="progress-overview-heading">
              <div><h2>Wyniki, które zrobiłeś</h2></div>
              <span className="progress-live-tag">Dane z treningów</span>
            </div>
            <div className="progress-stat-grid">
              <article className="progress-stat"><span className="progress-stat-icon">✦</span><strong>{stats.total}</strong><span>Ukończone treningi</span></article>
              <article className="progress-stat"><span className="progress-stat-icon">◷</span><strong>{formatDuration(stats.totalDuration)}</strong><span>Łączny czas treningów</span></article>
              <article className="progress-stat"><span className="progress-stat-icon">▦</span><strong>{stats.currentMonthCount}</strong><span>Treningi w tym miesiącu</span></article>
              <article className="progress-stat"><span className="progress-stat-icon">↗</span><strong>{stats.streak} {stats.streak === 1 ? 'dzień' : 'dni'}</strong><span>Aktualna seria regularności</span></article>
            </div>
          </section>

          <details className="progress-collapsible" open={openProgressSection === 'baseline'}><summary onClick={(event) => { event.preventDefault(); setOpenProgressSection(current => current === 'baseline' ? null : 'baseline'); }}>Punkt startowy i progresje</summary><div className="progress-collapsible-content">
          {baseline.testedAt && <div className="progress-baseline">
            <div className="progress-section-heading"><div><h2>Sprawdź, jak daleko zaszedłeś</h2></div></div>
            <p className="progress-muted">Porównanie testu początkowego z najlepszą zapisaną pojedynczą serią klasycznego ćwiczenia. To zapis treningowy, nie deklaracja aktualnego maksimum.</p>
            <div className="progress-baseline-grid">
              <article><span>Podciąganie klasyczne</span><strong>{baseline.pullup} <small>na starcie</small></strong><b>{stats.bestByExercise['9437fa1f-11b0-4253-893e-adbe6024b032'] ?? ', '} <small>najlepszy zapis</small></b>
                {stats.bestByExercise['9437fa1f-11b0-4253-893e-adbe6024b032'] != null && <em>{Math.max(0, stats.bestByExercise['9437fa1f-11b0-4253-893e-adbe6024b032'] - baseline.pullup) > 0 ? '+' : ''}{stats.bestByExercise['9437fa1f-11b0-4253-893e-adbe6024b032'] - baseline.pullup} powt. względem startu</em>}
              </article>
              <article><span>Pompki klasyczne</span><strong>{baseline.pushup} <small>na starcie</small></strong><b>{stats.bestByExercise['ce00e7c3-f849-4edc-a408-a8ba61cb99af'] ?? ', '} <small>najlepszy zapis</small></b>
                {stats.bestByExercise['ce00e7c3-f849-4edc-a408-a8ba61cb99af'] != null && <em>{Math.max(0, stats.bestByExercise['ce00e7c3-f849-4edc-a408-a8ba61cb99af'] - baseline.pushup) > 0 ? '+' : ''}{stats.bestByExercise['ce00e7c3-f849-4edc-a408-a8ba61cb99af'] - baseline.pushup} powt. względem startu</em>}
              </article>
            </div>
            <span className="progress-baseline-date">Test początkowy: {new Date(baseline.testedAt).toLocaleDateString('pl-PL')}</span>
          </div>}
          <section className="training-card progress-journey-card">
            <div className="progress-section-heading"><div><h2>Od pierwszego wariantu do klasycznych powtórzeń</h2></div><span className="progress-section-icon">↗</span></div>
            <p className="progress-muted">Twój postęp obliczam na podstawie najlepszej zapisanej serii w konkretnym wariancie. Nie sumujemy serii i nie traktujemy łatwiejszego ćwiczenia jak klasycznego podciągania lub pompki.</p>
            <div className="progress-journey-grid">
              {[pullupJourney, pushupJourney].map((journey) => journey && (
                <article className="progress-journey" key={journey.title}>
                  <div className="progress-journey-head"><div><h3>{journey.goalLabel}</h3></div><span className="progress-journey-step">ETAP {journey.stageIndex + 1}/7</span></div>
                  <div className="progress-journey-current">
                    <span>Aktualny wariant</span>
                    <strong>{journey.stageName}</strong>
                    <label style={{ display: 'block', marginTop: 14, fontWeight: 700, fontSize: 13 }}>
                      Zmień wariant
                      <select
                        value={profileProgressions[journey.title === 'Podciąganie' ? 'pullup' : 'pushup'] || journey.ids[journey.stageIndex]}
                        onChange={event => changeProgression(journey.title === 'Podciąganie' ? 'pullup' : 'pushup', event.target.value)}
                        disabled={!hasAccess || savingProgression === (journey.title === 'Podciąganie' ? 'pullup' : 'pushup')}
                        style={{ display: 'block', width: '100%', marginTop: 8, padding: '12px 14px', border: '1px solid #e5dce2', borderRadius: 12, background: '#fff', color: '#171717', font: 'inherit' }}
                      >
                        {journey.ids.map(id => {
                          const option = exercises.find(item => item.id === id);
                          return option ? <option key={id} value={id}>{option.name}</option> : null;
                        })}
                      </select>
                    </label>
                    {savingProgression === (journey.title === 'Podciąganie' ? 'pullup' : 'pushup') && <small>Zapisywanie wyboru…</small>}
                  </div>
                  {journey.hasRecord ? <>
                    <div className="progress-journey-result"><strong>{journey.best} {journey.stageName.toLowerCase().includes('zwis') ? 's' : 'powt.'}</strong><span>Najlepszy zapis w tym wariancie</span></div>
                    <div className="progress-journey-track"><span style={{ width: journey.percent + '%' }} /></div>
                    <div className="progress-journey-meta"><span>{journey.percent}% do progu tego etapu</span><span>Próg: {journey.stageTarget}</span></div>
                  </> : <div className="progress-empty progress-journey-empty"><strong>Brak zapisanego wyniku w tym wariancie</strong><span>Wykonaj trening i zapisz przynajmniej jedną serię, aby rozpocząć pomiar.</span></div>}
                  <div className="progress-journey-next">
                    <span>{journey.isFinal ? 'CEL KOŃCOWY' : journey.stageComplete ? 'NASTĘPNY ETAP' : 'CO DALEJ?'}</span>
                    <strong>{journey.isFinal ? (journey.finalHasRecord ? 'Najlepsza klasyczna seria: ' + journey.finalBest + ' / ' + journey.goal : 'Zapisz pierwszą klasyczną serię') : journey.stageComplete ? journey.nextStageName : 'Dobij do ' + (journey.stageTarget || 'progu') + (journey.stageName.toLowerCase().includes('zwis') ? ' sekund' : ' powtórzeń') + ' w tym wariancie'}</strong>
                    <small>{journey.isFinal ? 'Twój cel: ' + journey.goalLabel + '. To kierunek treningowy, nie gwarancja wyniku.' : 'Przejście dalej wymaga osiągnięcia górnej granicy zakresu w zapisanym wariancie. Ocenę techniki zostawiamy Tobie.'}</small>
                  </div>
                </article>
              ))}
            </div>
          </section>
          </div></details>

          <details className="progress-collapsible" open={openProgressSection === 'activity'}><summary onClick={(event) => { event.preventDefault(); setOpenProgressSection(current => current === 'activity' ? null : 'activity'); }}>Aktywność i kamienie milowe</summary><div className="progress-collapsible-content">
          <div className="progress-dashboard-grid">
            <section className="training-card progress-activity-card">
              <div className="progress-section-heading"><div><h2>Aktywność w ostatnich tygodniach</h2></div><span className="progress-section-icon">▥</span></div>
              <p className="progress-muted">Pokazuję liczbę treningów ukończonych w każdym tygodniu</p>
              <div className="progress-week-chart">
                {stats.weeks.map((week, index) => <div className="progress-week-column" key={week.label + index}>
                  <div className="progress-week-bar-track"><div className={'progress-week-bar' + (week.current ? ' current' : '')} style={{ height: Math.max(4, week.count / stats.maxWeekCount * 100) + '%' }} /></div>
                  <strong>{week.count || ''}</strong><span>{week.label}</span>
                </div>)}
              </div>
              <div className="progress-month-compare">
                <div><span>Ten miesiąc</span><strong>{stats.currentMonthCount} treningów</strong></div>
                <div><span>Poprzedni miesiąc · ten sam okres</span><strong>{stats.previousMonthCount} treningów</strong></div>
                <p>{stats.currentMonthCount > stats.previousMonthCount ? 'Świetnie, masz już więcej treningów niż w analogicznym okresie poprzedniego miesiąca.' : stats.currentMonthCount === stats.previousMonthCount ? 'Utrzymujesz tempo z analogicznego okresu poprzedniego miesiąca.' : 'Masz jeszcze czas, by poprawić wynik z analogicznego okresu poprzedniego miesiąca.'}</p>
              </div>
            </section>

            <section className="training-card progress-milestones-card">
              <div className="progress-section-heading"><div><h2>Kamienie milowe</h2></div><span className="progress-section-icon">✧</span></div>
              <p className="progress-muted">Małe etapy, które składają się na dużą zmianę.</p>
              <div className="progress-milestones">
                {stats.milestones.map(item => <div className={'progress-milestone' + (item.reached ? ' reached' : '')} key={item.value}>
                  <span className="progress-milestone-mark">{item.reached ? '✓' : item.value}</span>
                  <div><strong>{item.value} {item.value === 1 ? 'trening' : 'treningów'}</strong><div className="progress-milestone-track"><span style={{ width: item.progress + '%' }} /></div></div>
                  <small>{item.reached ? 'Zdobyte' : Math.max(0, item.value - stats.total) + ' do celu'}</small>
                </div>)}
              </div>
            </section>
          </div>
          </div></details>

          <details className="progress-collapsible" open={openProgressSection === 'records'}><summary onClick={(event) => { event.preventDefault(); setOpenProgressSection(current => current === 'records' ? null : 'records'); }}>Rekordy i historia wyników</summary><div className="progress-collapsible-content">
          <section className="training-card progress-records-card">
            <div className="progress-section-heading"><div><h2>Rekordy osobiste</h2></div><span className="progress-section-icon">♛</span></div>
            <p className="progress-muted">Najwyższy zapisany wynik w pojedynczej serii danego ćwiczenia.</p>
            {stats.records.length ? <div className="progress-record-grid">
              {stats.records.slice(0, 6).map((record, index) => <article className="progress-record" key={record.exerciseId + record.unit}>
                <span className="progress-record-rank">{index + 1 < 4 ? ['01', '02', '03'][index] : 'PB'}</span>
                <div><strong>{record.name}</strong><span>{record.workoutCount} {record.workoutCount === 1 ? 'trening' : 'treningów'} z tym ćwiczeniem</span></div>
                <b>{formatValue(record.best, record.unit)}</b>
              </article>)}
            </div> : <div className="progress-empty"><strong>Twój pierwszy rekord czeka</strong><span>Zapisz serie podczas treningu, a najlepsze wyniki pojawią się tutaj.</span></div>}
          </section>

          <section className="training-card progress-trend-card">
            <div className="progress-section-heading"><div><h2>Historia wyników</h2></div><span className="progress-section-icon">⌁</span></div>
            <p className="progress-muted">Porównuj najlepszy wynik z kolejnych treningów tego samego ćwiczenia.</p>
            {stats.records.length ? <>
              <label className="progress-trend-select">Wybierz ćwiczenie
                <select value={trendExerciseId} onChange={e => setTrendExerciseId(e.target.value)}>
                  {stats.records.map(record => <option key={record.exerciseId + record.unit} value={record.exerciseId}>{record.name}</option>)}
                </select>
              </label>
              {stats.trend.length > 1 ? <div className="progress-trend-chart">
                <div className="progress-trend-values"><strong>{formatValue(stats.trend[stats.trend.length - 1].value, trendExercise?.target_unit)}</strong><span>Ostatni zapis · {trendExercise?.name || 'Ćwiczenie'}</span></div>
                <div className="progress-trend-bars">
                  {stats.trend.map((item, index) => <div className="progress-trend-point" key={item.date + index}>
                    <div className="progress-trend-track"><span style={{ height: Math.max(5, item.value / Math.max(1, ...stats.trend.map(point => point.value)) * 100) + '%' }} /></div>
                    <b>{item.value}</b><small>{formatShortDate(item.date)}</small>
                  </div>)}
                </div>
              </div> : <div className="progress-empty"><strong>Potrzeba jeszcze jednego treningu</strong><span>Gdy zapiszesz kolejne wyniki tego ćwiczenia, pokażemy tutaj zmianę w czasie.</span></div>}
            </> : <div className="progress-empty"><strong>Historia zacznie się tutaj</strong><span>Po zapisaniu wyników w treningu zobaczysz, jak zmienia się Twoja forma.</span></div>}
          </section>
          </div></details>

          <section className="training-card progress-goals-card">
            <div className="progress-section-heading"><div><h2>Twoje cele</h2></div><span className="progress-section-icon">◎</span></div>
            <p className="progress-muted">Ustal konkretny wynik. Będę pokazywać Ci, jak blisko jesteś osiągnięcia celu.</p>
            <div className="progress-goal-summary"><span><strong>{activeGoals.length}</strong> aktywne</span><span><strong>{achievedGoals.length}</strong> osiągnięte</span></div>
            {goals.length ? <div className="progress-goal-list">
              {goals.map(goal => {
                const best = stats.bestByExercise[goal.exercise?.id] || 0;
                const percent = Math.min(100, Math.round(best / Math.max(1, goal.target_reps) * 100));
                const unit = goal.exercise?.target_unit || 'reps';
                const reachedByTraining = best >= goal.target_reps;
                return <article className={'progress-goal' + (goal.achieved_at ? ' is-achieved' : '')} key={goal.id}>
                  <div className="progress-goal-top"><div><strong>{goal.exercise?.name || 'Ćwiczenie'}</strong><span>Cel: {formatValue(goal.target_reps, unit)}</span></div><span className="progress-goal-status">{goal.achieved_at ? 'Osiągnięty' : reachedByTraining ? 'Wynik osiągnięty' : 'W trakcie'}</span></div>
                  <div className="progress-goal-progress"><span style={{ width: percent + '%' }} /></div>
                  <div className="progress-goal-bottom"><span>Najlepszy zapis: {formatValue(best, unit)} · {percent}%</span>{goal.due_date && <span>Termin: {new Date(goal.due_date + 'T12:00:00').toLocaleDateString('pl-PL')}</span>}</div>
                  {hasAccess&&<div className="progress-goal-actions">{!goal.achieved_at && <button className="btn small" onClick={() => completeGoal(goal.id)}>{reachedByTraining ? 'Potwierdź osiągnięcie' : 'Oznacz jako osiągnięty'}</button>}<button className="btn ghost small" onClick={() => removeGoal(goal.id)}>Usuń</button></div>}
                </article>;
              })}
              {goalsHasMore && <button className="btn ghost" onClick={loadMoreGoals} disabled={loadingMoreGoals}>{loadingMoreGoals ? 'Ładuję…' : 'Pokaż starsze cele'}</button>}
            </div> : <div className="progress-empty"><strong>Nie masz jeszcze celu</strong><span>Dodaj pierwszy cel poniżej i zacznij śledzić swój wynik.</span></div>}

            {hasAccess&&<div className="progress-add-goal">
              <h3>Dodaj nowy cel</h3>
              {exercises.length ? <form className="admin-form" onSubmit={addGoal}>
                <label>Ćwiczenie<select value={exerciseId} onChange={e => setExerciseId(e.target.value)}>{exercises.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label>Docelowy wynik ({exercises.find(item => item.id === exerciseId)?.target_unit === 'seconds' ? 'sekundy' : 'powtórzenia'})
                  <input type="number" min="1" max="1000" value={target} onChange={e => setTarget(e.target.value)} required />
                </label>
                <label>Termin (opcjonalnie)<input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></label>
                <button className="btn" disabled={saving || !exerciseId}>{saving ? 'Zapisuję…' : 'Dodaj cel'}</button>
              </form> : <p className="hint">Biblioteka ćwiczeń nie zawiera jeszcze opublikowanych pozycji.</p>}
            </div>}
          </section>
        </>}
      </main>
    </AuthShell>
  );
}
