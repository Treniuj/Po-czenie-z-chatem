'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

const fmtTime = (seconds) => {
  const safe = Math.max(0, Number(seconds) || 0);
  return String(Math.floor(safe / 60)).padStart(2, '0') + ':' + String(safe % 60).padStart(2, '0');
};

export default function TreningPage() {
  const router = useRouter();
  const [state, setState] = useState({ loading: true, error: '' });
  const [planWorkouts, setPlanWorkouts] = useState([]);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState('');
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [sets, setSets] = useState({});
  const [skipped, setSkipped] = useState([]);
  const [order, setOrder] = useState([]);
  const [mode, setMode] = useState('standard');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [restSeconds, setRestSeconds] = useState(60);
  const [timer, setTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const sb = useMemo(() => getSupabase(), []);

  const loadExercises = useCallback(async (workout, existing) => {
    const { data: rows, error } = await sb
      .from('plan_workout_exercises')
      .select('id, position, sets, exercise:exercises(id, name, technique, rest_seconds, reps_min, reps_max, photo1_url, photo2_url, video_url)')
      .eq('plan_workout_id', workout.plan_workout_id)
      .order('position', { ascending: true });

    if (error) throw error;
    const valid = (rows || []).filter((row) => row.exercise);
    setExercises(valid);
    const savedOrder = Array.isArray(workout.session_data?.exerciseOrder) ? workout.session_data.exerciseOrder : [];
    const ids = valid.map((row) => row.id);
    const nextOrder = [...savedOrder.filter((id) => ids.includes(id)), ...ids.filter((id) => !savedOrder.includes(id))];
    setOrder(nextOrder);
    setSkipped(Array.isArray(workout.session_data?.skippedIds) ? workout.session_data.skippedIds : []);
    setMode(workout.mode || 'standard');
    setNote(workout.note || '');
    setRestSeconds(Number(workout.session_data?.restSeconds) || 60);
    setActiveIndex(Math.max(0, nextOrder.indexOf(workout.session_data?.activeExerciseId)));
    const { data: savedSets, error: setsError } = await sb
      .from('workout_sets')
      .select('id, plan_workout_exercise_id, set_number, reps')
      .eq('workout_id', workout.id);
    if (setsError) throw setsError;
    const mapped = {};
    (savedSets || []).forEach((item) => {
      mapped[item.plan_workout_exercise_id + ':' + item.set_number] = item.reps;
    });
    setSets(mapped);
  }, [sb]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: sessionData } = await sb.auth.getSession();
        const user = sessionData.session?.user;
        if (!user) return router.replace('/logowanie/');

        const [{ data: profile, error: profileError }, { data: inProgress, error: activeError }] = await Promise.all([
          sb.from('profiles').select('nickname, active_plan_id').eq('id', user.id).maybeSingle(),
          sb.from('workouts').select('*').eq('user_id', user.id).eq('status', 'in_progress').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        ]);
        if (profileError) throw profileError;
        if (activeError) throw activeError;

        let planId = profile?.active_plan_id;
        if (!planId) {
          const { data: availablePlans, error: planError } = await sb.from('plans').select('id, name').eq('published', true).order('sort_order');
          if (planError) throw planError;
          planId = availablePlans?.[0]?.id || null;
        }

        let workouts = [];
        if (planId) {
          const { data, error: workoutError } = await sb.from('plan_workouts').select('id, name, position, approx_minutes').eq('plan_id', planId).order('position');
          if (workoutError) throw workoutError;
          workouts = data || [];
        }

        if (cancelled) return;
        setPlanWorkouts(workouts);
        setSelectedWorkoutId(inProgress?.plan_workout_id || workouts[0]?.id || '');
        setState({ loading: false, nickname: profile?.nickname || 'sportowcu', planId, error: '' });

        if (inProgress) {
          setActiveWorkout(inProgress);
          await loadExercises(inProgress, true);
        }
      } catch (error) {
        if (!cancelled) setState({ loading: false, error: error.message || 'Nie udało się pobrać treningu.' });
      }
    })();
    return () => { cancelled = true; };
  }, [sb, router, loadExercises]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimer((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (timer === 0) setTimerRunning(false);
  }, [timer]);

  const saveSession = useCallback(async (patch = {}) => {
    if (!activeWorkout) return;
    const sessionData = {
      ...(activeWorkout.session_data || {}),
      exerciseOrder: order,
      skippedIds: skipped,
      activeExerciseId: order[activeIndex] || null,
      restSeconds,
      ...patch,
    };
    const { error } = await sb.from('workouts').update({
      session_data: sessionData,
      note,
      mode,
      updated_at: new Date().toISOString(),
    }).eq('id', activeWorkout.id);
    if (error) setState((s) => ({ ...s, error: 'Nie udało się zapisać zmian. Sprawdź połączenie.' }));
    else setActiveWorkout((current) => current ? { ...current, session_data: sessionData, note, mode } : current);
  }, [activeWorkout, sb, order, skipped, activeIndex, restSeconds, note, mode]);

  async function startWorkout() {
    if (!selectedWorkoutId || busy) return;
    setBusy(true);
    setState((s) => ({ ...s, error: '' }));
    try {
      const { data: sessionData } = await sb.auth.getSession();
      const user = sessionData.session?.user;
      const { data: created, error } = await sb.from('workouts').insert({
        user_id: user.id,
        plan_workout_id: selectedWorkoutId,
        mode,
        status: 'in_progress',
        started_at: new Date().toISOString(),
        session_data: {},
      }).select('*').single();
      if (error) throw error;
      setActiveWorkout(created);
      await loadExercises(created, false);
    } catch (error) {
      setState((s) => ({ ...s, error: error.message || 'Nie udało się rozpocząć treningu. Sprawdź, czy masz aktywny dostęp.' }));
    } finally {
      setBusy(false);
    }
  }

  async function saveSet(exercise, setNumber, rawValue) {
    const value = Math.max(0, Math.min(1000, Number(rawValue) || 0));
    const key = exercise.id + ':' + setNumber;
    setSets((current) => ({ ...current, [key]: value }));
    if (!activeWorkout) return;
    const actualExerciseId = exercise.exercise.id;
    const { error } = await sb.from('workout_sets').upsert({
      workout_id: activeWorkout.id,
      plan_workout_exercise_id: exercise.id,
      exercise_id: actualExerciseId,
      set_number: setNumber,
      reps: value,
    }, { onConflict: 'workout_id,plan_workout_exercise_id,set_number' });
    if (error) setState((s) => ({ ...s, error: 'Nie udało się zapisać serii. Spróbuj ponownie.' }));
  }

  async function toggleSkip(id) {
    const next = skipped.includes(id) ? skipped.filter((item) => item !== id) : [...skipped, id];
    setSkipped(next);
    await saveSession({ skippedIds: next });
  }

  async function moveExercise(id, direction) {
    const index = order.indexOf(id);
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
    await saveSession({ exerciseOrder: next });
  }

  async function finishWorkout() {
    if (!activeWorkout || busy) return;
    setBusy(true);
    try {
      const duration = Math.max(0, Math.floor((Date.now() - new Date(activeWorkout.started_at).getTime()) / 1000));
      const { error } = await sb.from('workouts').update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        duration_seconds: duration,
        note,
        mode,
        session_data: { ...(activeWorkout.session_data || {}), exerciseOrder: order, skippedIds: skipped, restSeconds },
        updated_at: new Date().toISOString(),
      }).eq('id', activeWorkout.id);
      if (error) throw error;
      const finishedSetCount = Object.values(sets).filter((value) => Number(value) > 0).length;
      setActiveWorkout(null);
      setExercises([]);
      setSets({});
      setSkipped([]);
      setOrder([]);
      setState((s) => ({ ...s, completed: true, duration, finishedSetCount }));
    } catch (error) {
      setState((s) => ({ ...s, error: error.message || 'Nie udało się zakończyć treningu.' }));
    } finally {
      setBusy(false);
    }
  }

  async function abandonWorkout() {
    if (!activeWorkout || busy) return;
    if (!window.confirm('Przerwać trening? Zapisane serie pozostaną w historii, a trening będzie można wznowić.')) return;
    await saveSession();
    setActiveWorkout(null);
    setExercises([]);
    setSets({});
    setState((s) => ({ ...s, paused: true }));
  }

  const orderedExercises = order.map((id) => exercises.find((item) => item.id === id)).filter(Boolean);
  const completedSets = Object.values(sets).filter((value) => Number(value) > 0).length;
  const totalSets = exercises.reduce((sum, item) => sum + item.sets, 0);
  const currentExercise = orderedExercises[activeIndex] || orderedExercises.find((item) => !skipped.includes(item.id));
  const currentIndex = currentExercise ? orderedExercises.findIndex((item) => item.id === currentExercise.id) : -1;

  if (state.loading) return <AuthShell><p className="hint">Ładuję trening…</p></AuthShell>;

  return (
    <AuthShell>
      <div className="training-top">
        <div>
          <p className="training-eyebrow">TREN!UJ / TRENING</p>
          <h1>Twój trening</h1>
          <p className="hint">Cześć, {state.nickname}. Zapisujemy Twoje serie na bieżąco.</p>
        </div>
        <Link className="btn ghost small" href="/panel/">Panel główny</Link>
      </div>

      {state.error && <div className="msg err" role="alert">{state.error}</div>}
      {state.completed && (
        <div className="training-success">
          <strong>Trening zakończony!</strong>
          <span>Czas: {fmtTime(state.duration)} · zapisano {state.finishedSetCount || 0} serii.</span>
          <button className="btn small" onClick={() => setState((s) => ({ ...s, completed: false }))}>OK</button>
        </div>
      )}

      {!activeWorkout && (
        <section className="training-card">
          <span className="training-eyebrow">WYBIERZ JEDNOSTKĘ</span>
          <h2>Od czego zaczynamy?</h2>
          {planWorkouts.length ? (
            <>
              <div className="training-choice-list">
                {planWorkouts.map((item) => (
                  <button key={item.id} type="button" className={'training-choice' + (selectedWorkoutId === item.id ? ' selected' : '')} onClick={() => setSelectedWorkoutId(item.id)}>
                    <span><strong>{item.name}</strong><small>{item.approx_minutes ? 'Około ' + item.approx_minutes + ' min' : 'Czas zależy od tempa'}</small></span>
                    <span className="training-radio">{selectedWorkoutId === item.id ? '✓' : ''}</span>
                  </button>
                ))}
              </div>
              <div className="training-mode">
                <label htmlFor="mode">Tryb treningu</label>
                <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="standard">Standardowy</option>
                  <option value="circuit">Obwodowy</option>
                </select>
              </div>
              <button className="btn" disabled={!selectedWorkoutId || busy} onClick={startWorkout}>{busy ? 'Uruchamiam…' : 'Rozpocznij trening'}</button>
            </>
          ) : (
            <p className="hint">Nie masz jeszcze przypisanego opublikowanego planu z treningami. Gdy dodamy plan w panelu administratora, pojawi się tutaj.</p>
          )}
        </section>
      )}

      {activeWorkout && (
        <div className="training-layout">
          <section className="training-card training-main">
            <div className="training-session-head">
              <div>
                <span className="training-eyebrow">{mode === 'circuit' ? 'TRYB OBWODOWY' : 'TRYB STANDARDOWY'}</span>
                <h2>{planWorkouts.find((item) => item.id === activeWorkout.plan_workout_id)?.name || 'Trening'}</h2>
              </div>
              <span className="training-progress">{completedSets}/{totalSets} serii</span>
            </div>

            <div className="training-progress-track"><span style={{ width: (totalSets ? Math.min(100, completedSets / totalSets * 100) : 0) + '%' }} /></div>

            {currentExercise ? (
              <div className="training-exercise">
                <div className="training-exercise-head">
                  <div>
                    <span className="training-eyebrow">ĆWICZENIE {Math.max(1, currentIndex + 1)} / {orderedExercises.length}</span>
                    <h3>{currentExercise.exercise.name}</h3>
                    <p className="training-reps">Cel: {currentExercise.exercise.reps_min}–{currentExercise.exercise.reps_max} powtórzeń · {currentExercise.sets} serii</p>
                  </div>
                  <button className="training-skip" onClick={() => toggleSkip(currentExercise.id)}>{skipped.includes(currentExercise.id) ? 'Przywróć' : 'Pomiń ćwiczenie'}</button>
                </div>

                <div className="training-media">
                  {currentExercise.exercise.photo1_url && <img src={currentExercise.exercise.photo1_url} alt={'Instrukcja: ' + currentExercise.exercise.name} />}
                  {currentExercise.exercise.photo2_url && <img src={currentExercise.exercise.photo2_url} alt={'Drugi etap: ' + currentExercise.exercise.name} />}
                  {currentExercise.exercise.video_url && <a href={currentExercise.exercise.video_url} target="_blank" rel="noreferrer">Otwórz film instruktażowy ↗</a>}
                </div>
                {currentExercise.exercise.technique && <div className="training-technique"><strong>Technika</strong><p>{currentExercise.exercise.technique}</p></div>}

                <div className="training-sets">
                  {Array.from({ length: currentExercise.sets }, (_, index) => {
                    const setNumber = index + 1;
                    const key = currentExercise.id + ':' + setNumber;
                    return (
                      <div className="training-set-row" key={key}>
                        <span>Seria {setNumber}</span>
                        <button aria-label="Zmniejsz powtórzenia" onClick={() => saveSet(currentExercise, setNumber, Math.max(0, (sets[key] || 0) - 1))}>−</button>
                        <input aria-label={'Powtórzenia w serii ' + setNumber} type="number" min="0" max="1000" value={sets[key] ?? 0} onChange={(e) => saveSet(currentExercise, setNumber, e.target.value)} />
                        <button aria-label="Zwiększ powtórzenia" onClick={() => saveSet(currentExercise, setNumber, (sets[key] || 0) + 1)}>+</button>
                        <span className="training-rep-label">powt.</span>
                      </div>
                    );
                  })}
                </div>

                <div className="training-rest">
                  <div><strong>Przerwa</strong><span>Ustaw własny czas odpoczynku</span></div>
                  <input aria-label="Długość przerwy w sekundach" type="number" min="0" max="900" value={restSeconds} onChange={(e) => { setRestSeconds(Math.max(0, Number(e.target.value) || 0)); saveSession({ restSeconds: Math.max(0, Number(e.target.value) || 0) }); }} />
                  <button className="btn small" onClick={() => { setTimer(restSeconds); setTimerRunning(true); }}>Start przerwy</button>
                </div>
                <div className="training-timer">
                  <strong>{fmtTime(timer)}</strong>
                  <div><button onClick={() => setTimerRunning((v) => !v)}>{timerRunning ? 'Pauza' : 'Wznów'}</button><button onClick={() => { setTimer(0); setTimerRunning(false); }}>Reset</button></div>
                </div>

                <div className="training-navigation">
                  <button className="btn ghost small" disabled={currentIndex <= 0} onClick={() => { setActiveIndex(currentIndex - 1); saveSession({ activeExerciseId: orderedExercises[currentIndex - 1]?.id }); }}>Poprzednie</button>
                  <button className="btn small" disabled={currentIndex >= orderedExercises.length - 1} onClick={() => { setActiveIndex(currentIndex + 1); saveSession({ activeExerciseId: orderedExercises[currentIndex + 1]?.id }); }}>Następne ćwiczenie</button>
                </div>
              </div>
            ) : <p className="hint">Nie ma już ćwiczeń do wykonania. Możesz zakończyć trening.</p>}

            <div className="training-note">
              <label htmlFor="training-note">Prywatna notatka do treningu</label>
              <textarea id="training-note" rows="3" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => saveSession()} placeholder="Jak się dziś czułeś? Co chcesz zapamiętać?" />
            </div>
            <div className="training-footer-actions">
              <button className="btn ghost" onClick={abandonWorkout} disabled={busy}>Zapisz i wyjdź</button>
              <button className="btn" onClick={finishWorkout} disabled={busy}>{busy ? 'Zapisuję…' : 'Zakończ trening'}</button>
            </div>
          </section>

          <aside className="training-card training-sidebar">
            <span className="training-eyebrow">PLAN TRENINGU</span>
            <h3>Ćwiczenia</h3>
            <p className="hint">Możesz zmienić kolejność lub pominąć ćwiczenie. Zmiany zapisują się automatycznie.</p>
            <ol className="training-exercise-list">
              {orderedExercises.map((item, index) => (
                <li key={item.id} className={(skipped.includes(item.id) ? 'is-skipped' : '') + (currentExercise?.id === item.id ? ' is-current' : '')}>
                  <button onClick={() => { setActiveIndex(index); saveSession({ activeExerciseId: item.id }); }}>
                    <span>{index + 1}. {item.exercise.name}</span>
                    <small>{item.sets} serii</small>
                  </button>
                  <div><button aria-label="Przesuń ćwiczenie w górę" onClick={() => moveExercise(item.id, -1)} disabled={index === 0}>↑</button><button aria-label="Przesuń ćwiczenie w dół" onClick={() => moveExercise(item.id, 1)} disabled={index === orderedExercises.length - 1}>↓</button></div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}
    </AuthShell>
  );
}
