'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { signExerciseMediaRows } from '../../lib/exercise-media';
import { sortCoreExercises, getCoreExerciseNumber } from '../../lib/core-exercise-order.mjs';
import { hasActiveAccess } from '../../lib/access-control.mjs';
import { WORKOUT_AUTO_PAUSE_MS, shouldAutoPause } from '../../lib/workout-auto-pause.mjs';

const WORKOUT_AUTO_FINISH_MS = 2 * 60 * 60 * 1000;
import { buildWorkoutSetMutation } from '../../lib/workout-set-persistence.mjs';
import { calculateWorkoutDurationSeconds } from '../../lib/workout-duration.mjs';
import { getCircuitNextStep, getCircuitPreviousStep, getCircuitPairRounds, isCircuitExerciseComplete, getCircuitTotalSets } from '../../lib/workout-circuit.mjs';
import { getExerciseRestSeconds, getWorkoutNextStep, shouldRestAfterWorkoutStep } from '../../lib/workout-rest-flow.mjs';
import { getRestTimerRemaining, pauseRestTimer, resumeRestTimer, resetRestTimer, updateRestTimerAfterReset } from '../../lib/workout-rest-timer.mjs';

function getYouTubeEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    const id = parsed.hostname.includes('youtu.be') ? parsed.pathname.slice(1) : parsed.pathname.includes('/shorts/') ? parsed.pathname.split('/shorts/')[1]?.split('/')[0] : parsed.searchParams.get('v');
    return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : null;
  } catch { return null; }
}

function getNextWorkoutId(workouts, lastCompletedWorkoutId) {
  if (!Array.isArray(workouts) || workouts.length === 0) return '';
  const lastIndex = workouts.findIndex((workout) => workout.id === lastCompletedWorkoutId);
  return workouts[(lastIndex + 1) % workouts.length]?.id || workouts[0].id;
}

const fmtTime = (seconds) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return String(Math.floor(safe / 60)).padStart(2, '0') + ':' + String(safe % 60).padStart(2, '0');
};

function getWorkoutSetKey(exercise, setNumber) {
  const identity = exercise?.id ?? `exercise:${exercise?.exercise?.id ?? 'unknown'}`;
  return identity + ':' + setNumber;
}

const PROGRESSION_IDS = {
  podciaganie: ['dc635b2c-3def-4728-bdc4-42061d5c6544','8df7f261-d5ad-44f8-ab70-39bb4675b59d','da80ce1a-c212-4e85-ace5-5b5c85cb1d75','cbd9a559-dc87-4acc-aec0-fb04b8839043','f561c802-aaa7-40e4-b2db-4099b23a8298','3405570e-2471-417b-8889-10b3b57ed22b','6f854935-736c-4fb5-9bbc-3e682e80754c','9437fa1f-11b0-4253-893e-adbe6024b032'],
  pompki: ['4dea66a6-70dc-4119-8ccc-e2a191149010','f904c3e8-33d2-4604-ba9f-b1b5d71db9f0','12f63cfa-e18b-40fe-b35e-d5e98de219dc','5d68787b-b6a9-48c2-843a-c4212cc14713','69d2ad9d-5e24-40ba-907b-7f62111c4241','ad732a92-eec2-4bc5-8694-0d3f64a46597','770e593c-5f6b-4877-83ab-4193e9ece9bc','ce00e7c3-f849-4edc-a408-a8ba61cb99af'],
  nogi: ['d79e391f-d0f6-4ebb-9886-21b743b8bd04','60117ca8-1a15-4c3f-8eb3-b463346a5097','003d34cb-1c64-4422-9d03-c3fbc152f7be','c5d84e3d-f56f-4ab9-9710-0a764117fe6a','64a4e85c-d164-4842-97c5-2625ff19ca77'],
  brzuch: ['8da837f5-f13c-41d2-bc25-8e86e80b1b67','fd73fa04-a1d2-44ae-92e1-c40ef7382331','1532ad59-c998-431e-9ab0-50a4ab4b89ac','6ed0f09a-6e62-4c87-86f3-f5c5645b29e4','2b9bc06d-bbe7-4f3e-910f-3715794ff891','1ed560a3-a93b-45ee-a218-dfb58134ebec','950c5739-0fcd-497d-ad63-3e616ace2766','46108649-a403-406d-b3ff-20b6ebf6cc56','ae3e289e-0298-45e4-820c-0f7c78da52b5']
};
const DEFAULT_PROGRESSION = {
  progression_pullup_id: '3405570e-2471-417b-8889-10b3b57ed22b',
  progression_pushup_id: '69d2ad9d-5e24-40ba-907b-7f62111c4241',
  progression_legs_id: '60117ca8-1a15-4c3f-8eb3-b463346a5097',
  progression_abs_id: '6ed0f09a-6e62-4c87-86f3-f5c5645b29e4',
};
const PREF_FIELD = { podciaganie: 'progression_pullup_id', pompki: 'progression_pushup_id', nogi: 'progression_legs_id', brzuch: 'progression_abs_id' };
function resolveDynamicExercise(row, library, prefs) {
  if (row.exercise) return row;
  const category = row.progression_category;
  const chain = PROGRESSION_IDS[category];
  if (!chain) return row;
  const chosenId = prefs?.[PREF_FIELD[category]] || DEFAULT_PROGRESSION[PREF_FIELD[category]];
  const baseIndex = chain.indexOf(chosenId);
  const targetIndex = Math.max(0, Math.min(chain.length - 1, (baseIndex < 0 ? 0 : baseIndex) + (row.progression_offset || 0)));
  const exercise = library.find(item => item.id === chain[targetIndex]);
  return exercise ? { ...row, exercise } : row;
}

export default function TreningPage() {
  const router = useRouter();
  const [state, setState] = useState({ loading: true, error: '' });
  const [activeVideo, setActiveVideo] = useState(null);
  const [planWorkouts, setPlanWorkouts] = useState([]);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState('');
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [exerciseOptions, setExerciseOptions] = useState([]);
  const [progressionPrefs, setProgressionPrefs] = useState(DEFAULT_PROGRESSION);
  const [sets, setSets] = useState({});
  const [previousSets, setPreviousSets] = useState({});
  const [setDrafts, setSetDrafts] = useState({});
  const [pendingTransition, setPendingTransition] = useState(null);
  const [editingRestResult, setEditingRestResult] = useState(false);
  const [restResultDraft, setRestResultDraft] = useState('');
  const [showRestTimeEditor, setShowRestTimeEditor] = useState(false);
  const [restTimeDraft, setRestTimeDraft] = useState('');
  const [timerReset, setTimerReset] = useState(false);
  const setSubmitInFlightRef = useRef(false);
  const restTransitionInFlightRef = useRef(false);
  const hydratedWorkoutIdRef = useRef(null);
  const timerRestoredRef = useRef(false);
  const [skipped, setSkipped] = useState([]);
  const [mode, setMode] = useState('standard');
  const [note, setNote] = useState('');
  const [completionSummary, setCompletionSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const [autoPauseWorkoutEnabled, setAutoPauseWorkoutEnabled] = useState(true);
  const autoPauseTimerRef = useRef(null);
  const autoFinishTimerRef = useRef(null);
  const finishWorkoutRef = useRef(null);
  const pendingSetWritesRef = useRef(new Map());
  const completionTriggeredRef = useRef(null);
  const autoCompletionAttemptedRef = useRef(null);
  const [restSeconds, setRestSeconds] = useState(0);
  const [timer, setTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerEndsAt, setTimerEndsAt] = useState(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState('default');
  const notifiedTimerEnd = useRef(null);
  const audioContextRef = useRef(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [previewExercises, setPreviewExercises] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewRequestRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showExerciseList, setShowExerciseList] = useState(false);
  const [pendingExerciseChange, setPendingExerciseChange] = useState(null);
  const [expandedExerciseId, setExpandedExerciseId] = useState(null);
  const [circuitRound, setCircuitRound] = useState(1);
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

  const sb = useMemo(() => getSupabase(), []);

  // Blokuj przewijanie strony pod spodem, gdy otwarte jest mobilne okno akcji
  // (Przerwa / Technika / Zmień ćwiczenie), lista ćwiczeń lub modal filmu.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let locked = false;
    let savedScrollY = 0;
    let previousBodyStyles = null;

    const syncScrollLock = () => {
      const actionModalOpen = Boolean(document.querySelector('.training-main .training-action-item[open]'));
      const modalOpen = Boolean(completionSummary) || showExerciseList || Boolean(pendingExerciseChange) || Boolean(activeVideo) || Boolean(pendingTransition) || actionModalOpen;

      if (modalOpen && !locked) {
        locked = true;
        savedScrollY = window.scrollY || window.pageYOffset || 0;
        previousBodyStyles = {
          position: document.body.style.position,
          top: document.body.style.top,
          left: document.body.style.left,
          right: document.body.style.right,
          width: document.body.style.width,
          overflow: document.body.style.overflow,
        };
        document.documentElement.classList.add('training-modal-scroll-locked');
        document.body.classList.add('training-modal-scroll-locked');
        document.body.style.position = 'fixed';
        document.body.style.top = '-' + savedScrollY + 'px';
        document.body.style.left = '0';
        document.body.style.right = '0';
        document.body.style.width = '100%';
        document.body.style.overflow = 'hidden';
      } else if (!modalOpen && locked) {
        locked = false;
        document.documentElement.classList.remove('training-modal-scroll-locked');
        document.body.classList.remove('training-modal-scroll-locked');
        if (previousBodyStyles) {
          Object.entries(previousBodyStyles).forEach(([key, value]) => { document.body.style[key] = value; });
        }
        window.scrollTo(0, savedScrollY);
        previousBodyStyles = null;
      }
    };

    syncScrollLock();
    const observer = new MutationObserver(syncScrollLock);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => {
      observer.disconnect();
      if (locked) {
        document.documentElement.classList.remove('training-modal-scroll-locked');
        document.body.classList.remove('training-modal-scroll-locked');
        if (previousBodyStyles) {
          Object.entries(previousBodyStyles).forEach(([key, value]) => { document.body.style[key] = value; });
        }
        window.scrollTo(0, savedScrollY);
      }
    };
  }, [completionSummary, showExerciseList, pendingExerciseChange, activeVideo]);

  useEffect(() => {
    const requestId = ++previewRequestRef.current;
    if (!selectedWorkoutId || activeWorkout) {
      setPreviewExercises([]);
      setPreviewLoading(false);
      return;
    }

    // Nie pokazuj ćwiczeń z poprzedniego dnia podczas pobierania nowego podglądu.
    setPreviewExercises([]);
    setPreviewLoading(true);

    let cancelled = false;
    (async () => {
      const { data, error } = await sb.from('plan_workout_exercises')
        .select('id,position,sets,progression_category,progression_offset,rest_min_seconds,rest_max_seconds,exercise:exercises(id,name,reps_min,reps_max,target_unit,rest_seconds)')
        .eq('plan_workout_id', selectedWorkoutId)
        .order('position');

      if (cancelled || requestId !== previewRequestRef.current) return;

      if (error) {
        setPreviewExercises([]);
        setState(current => ({ ...current, error: 'Nie udało się wczytać podglądu tej jednostki. Wybierz ją ponownie.' }));
      } else {
        setPreviewExercises((data || [])
          .map(row => resolveDynamicExercise(row, exerciseOptions, progressionPrefs))
          .filter(row => row.exercise));
      }
      setPreviewLoading(false);
    })();

    return () => { cancelled = true; };
  }, [sb, selectedWorkoutId, activeWorkout, exerciseOptions, progressionPrefs]);

  const loadExercises = useCallback(async (workout, existing, prefsOverride = progressionPrefs) => {
    const { data: rows, error } = await sb
      .from('plan_workout_exercises')
      .select('id, position, sets, progression_category, progression_offset, rest_min_seconds, rest_max_seconds, exercise:exercises(id, name, technique, rest_seconds, reps_min, reps_max, target_unit, photo1_url, photo2_url, video_url, category_id)')
      .eq('plan_workout_id', workout.plan_workout_id)
      .order('position', { ascending: true });

    if (error) throw error;
    const valid = (rows || []);
    const { data: library, error: libraryError } = await sb.from('exercises').select('id, name, technique, rest_seconds, reps_min, reps_max, target_unit, photo1_url, photo2_url, video_url, category_id').eq('published', true).order('name');
    if (libraryError) throw libraryError;
    const signedLibrary = await signExerciseMediaRows(sb, library || []);
    const signedLibraryById = new Map(signedLibrary.map(item => [item.id, item]));
    setExerciseOptions(signedLibrary);
    const overrides = workout.session_data?.exerciseOverrides || {};
    // Ćwiczenia progresywne mogą nie mieć bezpośredniego exercise_id.
    // Rozwiąż ich wariant z ustawień użytkownika, tak samo jak w podglądzie planu.
    const resolvedRows = valid.map(row => ({
      ...row,
      exercise: signedLibraryById.get(overrides[row.id]) || signedLibraryById.get(row.exercise?.id) || row.exercise,
    })).map(row => resolveDynamicExercise(row, signedLibrary, prefsOverride));
    const withOverrides = resolvedRows.filter(row => row.exercise);
    if (withOverrides.length !== valid.length) {
      setState(current => ({
        ...current,
        error: 'Niektórych ćwiczeń z tego planu nie udało się wczytać. Sprawdź bibliotekę ćwiczeń lub wybierz inny plan.',
      }));
    }
    setExercises(withOverrides);
    const ids = withOverrides.map((row) => row.id);
    setSkipped(Array.isArray(workout.session_data?.skippedIds) ? workout.session_data.skippedIds : []);
    setMode(workout.mode || 'standard');
    setNote(workout.note || '');
    const savedActiveIndex = ids.indexOf(workout.session_data?.activeExerciseId);
    setActiveIndex(savedActiveIndex >= 0 ? savedActiveIndex : 0);
    setCircuitRound(Math.max(1, Number(workout.session_data?.circuitRound) || 1));
    // Baza jest źródłem prawdy. Lokalny zapis jest awaryjnym odzyskiem
    // wyłącznie wtedy, gdy zapis przejścia do bazy wcześniej się nie udał.
    const storedRestState = (() => { try { return JSON.parse(localStorage.getItem('treniuj_rest_timer') || 'null'); } catch { return null; } })();
    const databaseTransition = workout.session_data?.pendingTransition || null;
    const savedTransition = databaseTransition || (
      storedRestState?.workoutId === workout.id && storedRestState.pendingTransition?.saveFailed
        ? storedRestState.pendingTransition
        : null
    );
    setPendingTransition(savedTransition);
    const selected = withOverrides[savedActiveIndex >= 0 ? savedActiveIndex : 0];
    setRestSeconds(savedTransition?.durationSeconds != null ? Math.max(0, Number(savedTransition.durationSeconds) || 0) : getExerciseRestSeconds(selected));
    const { data: savedSets, error: setsError } = await sb
      .from('workout_sets')
      .select('id, plan_workout_exercise_id, set_number, reps, value_unit')
      .eq('workout_id', workout.id);
    if (setsError) throw setsError;
    const mapped = {};
    (savedSets || []).forEach((item) => {
      const key = item.plan_workout_exercise_id
        ? item.plan_workout_exercise_id + ':' + item.set_number
        : 'exercise:' + item.exercise_id + ':' + item.set_number;
      mapped[key] = item.reps;
    });
    setSets(mapped);

    // Wyniki pokazujemy wyłącznie z poprzedniego ukończonego treningu tej samej jednostki planu.
    // Dodatkowo dopasowujemy konkretne ćwiczenie i jego wariant.
    const previousResultMap = {};
    try {
      const exerciseIds = [...new Set(withOverrides.map(item => item.exercise?.id).filter(Boolean))];
      if (workout.user_id && workout.plan_workout_id && exerciseIds.length) {
        const { data: previousWorkouts, error: previousWorkoutsError } = await sb
          .from('workouts')
          .select('id, completed_at')
          .eq('user_id', workout.user_id)
          .eq('plan_workout_id', workout.plan_workout_id)
          .eq('status', 'completed')
          .neq('id', workout.id)
          .order('completed_at', { ascending: false })
          .limit(20);
        if (!previousWorkoutsError && previousWorkouts?.length) {
          const historyOrder = new Map(previousWorkouts.map((item, index) => [item.id, index]));
          const { data: historySets, error: historySetsError } = await sb
            .from('workout_sets')
            .select('workout_id, plan_workout_exercise_id, exercise_id, set_number, reps, value_unit')
            .in('workout_id', previousWorkouts.map(item => item.id))
            .in('exercise_id', exerciseIds);
          if (!historySetsError) {
            (historySets || [])
              .slice()
              .sort((a, b) => (historyOrder.get(a.workout_id) ?? 999) - (historyOrder.get(b.workout_id) ?? 999))
              .forEach(item => {
                if (!item.plan_workout_exercise_id || item.reps == null) return;
                const key = item.plan_workout_exercise_id + ':' + item.exercise_id + ':' + item.set_number;
                if (!(key in previousResultMap)) previousResultMap[key] = { reps: item.reps, value_unit: item.value_unit };
              });
          }
        }
      }
    } catch {}
    setPreviousSets(previousResultMap);
    try {
      const savedDrafts = JSON.parse(localStorage.getItem('treniuj_workout_drafts_' + workout.id) || 'null');
      setSetDrafts(savedDrafts && typeof savedDrafts === 'object' ? savedDrafts : {});
    } catch { setSetDrafts({}); }
    if (savedTransition) {
      try {
        const storedTimer = JSON.parse(localStorage.getItem('treniuj_rest_timer') || 'null');
        if (!storedTimer || storedTimer.workoutId !== workout.id) {
          setTimer(Math.max(0, Number(savedTransition.remainingSeconds) || 0));
          setTimerRunning(false); setTimerEndsAt(null); setTimerReset(false);
        }
      } catch { setTimer(Math.max(0, Number(savedTransition.remainingSeconds) || 0)); }
    } else {
      setTimer(0);
      setTimerRunning(false);
      setTimerEndsAt(null);
      setTimerReset(false);
      try {
        const storedTimer = JSON.parse(localStorage.getItem('treniuj_rest_timer') || 'null');
        if (storedTimer?.workoutId === workout.id) localStorage.removeItem('treniuj_rest_timer');
      } catch {}
    }
    hydratedWorkoutIdRef.current = workout.id;
  }, [sb, progressionPrefs]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: sessionData } = await sb.auth.getSession();
        const user = sessionData.session?.user;
        if (!user) return router.replace('/logowanie/');
        const { data: adminRow, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
        if (adminError) throw adminError;
        if (!adminRow) {
          const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
          if (syncError) throw new Error('Nie udało się potwierdzić płatności. Odśwież stronę za chwilę.');
          const { data: accessRows, error: accessError } = await sb.from('access_periods').select('starts_at, ends_at, source').eq('user_id', user.id).order('ends_at', { ascending: false });
          if (accessError) throw accessError;
          const now = Date.now();
          const hasAccess = hasActiveAccess(accessRows, now);
          if (!hasAccess) { if (!cancelled) setState({ loading: false, locked: true, nickname: 'sportowcu', error: '' }); return; }
        }

        const [{ data: profile, error: profileError }, { data: inProgress, error: activeError }] = await Promise.all([
          sb.from('profiles').select('nickname, active_plan_id, progression_pullup_id, progression_pushup_id, progression_legs_id, progression_abs_id, auto_pause_workout').eq('id', user.id).maybeSingle(),
          sb.from('workouts').select('*').eq('user_id', user.id).eq('status', 'in_progress').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        ]);
        if (profileError) throw profileError;
        if (activeError) throw activeError;

        const { data: publishedPlans, error: planError } = await sb.from('plans').select('id, name, description').eq('published', true).order('sort_order');
        if (planError) throw planError;
        const plans = publishedPlans || [];
        let planId = plans.some((item) => item.id === profile?.active_plan_id) ? profile.active_plan_id : (plans[0]?.id || null);

        let workouts = [];
        if (planId) {
          const { data, error: workoutError } = await sb.from('plan_workouts').select('id, name, position, approx_minutes').eq('plan_id', planId).order('position');
          if (workoutError) throw workoutError;
          workouts = data || [];
        }

        let lastCompletedWorkoutId = null;
        if (workouts.length) {
          const { data: lastCompleted, error: historyError } = await sb.from('workouts')
            .select('plan_workout_id')
            .eq('user_id', user.id)
            .eq('status', 'completed')
            .in('plan_workout_id', workouts.map((item) => item.id))
            .order('completed_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (historyError) throw historyError;
          lastCompletedWorkoutId = lastCompleted?.plan_workout_id || null;
        }

        if (cancelled) return;
        const savedProgressions = { ...DEFAULT_PROGRESSION, ...Object.fromEntries(Object.keys(DEFAULT_PROGRESSION).map(key => [key, profile?.[key] || DEFAULT_PROGRESSION[key]])) };
        setProgressionPrefs(savedProgressions);
        setAutoPauseWorkoutEnabled(profile?.auto_pause_workout ?? true);
        const { data: libraryRows, error: libraryError } = await sb.from('exercises')
          .select('id,name,technique,rest_seconds,reps_min,reps_max,target_unit,photo1_url,photo2_url,video_url,category_id')
          .eq('published', true).order('name');
        if (libraryError) throw libraryError;
        setExerciseOptions(await signExerciseMediaRows(sb, libraryRows || []));
        setAvailablePlans(plans);
        setPlanWorkouts(workouts);
        setSelectedWorkoutId(inProgress?.plan_workout_id || getNextWorkoutId(workouts, lastCompletedWorkoutId));
        setMode(inProgress?.mode === 'circuit' ? 'circuit' : 'standard');
        setState({ loading: false, nickname: profile?.nickname || 'sportowcu', planId, error: '' });

        if (inProgress) {
          setActiveWorkout(inProgress);
          await loadExercises(inProgress, true, savedProgressions);
        }
      } catch (error) {
        if (!cancelled) setState({ loading: false, error: error.message || 'Nie udało się pobrać treningu.' });
      }
    })();
    return () => { cancelled = true; };
  // Inicjalizację wykonujemy raz dla załadowanej sesji. loadExercises zmienia
  // referencję po odczycie progresji użytkownika; dodanie go do zależności
  // ponownie uruchamiało cały loader i nadpisywało wybór dnia A/B/C.
  // Wznowienie treningu dostaje jawnie savedProgressions, więc nie potrzebuje
  // ponownego uruchamiania inicjalizacji po zmianie preferencji.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sb, router]);

  useEffect(() => {
    if (!activeWorkout || hydratedWorkoutIdRef.current !== activeWorkout.id) return;
    try { localStorage.setItem('treniuj_workout_drafts_' + activeWorkout.id, JSON.stringify(setDrafts)); } catch {}
  }, [activeWorkout?.id, setDrafts]);

  useEffect(() => {
    if ('Notification' in window) setNotificationPermission(Notification.permission);
    try { setSoundEnabled(localStorage.getItem('treniuj_timer_sound') !== 'off'); } catch { setSoundEnabled(true); }
  }, []);

  const playTimerSound = useCallback(async () => {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current || new AudioContextClass();
      audioContextRef.current = ctx;
      if (ctx.state === 'suspended') await ctx.resume();
      // Dwa ciche, łagodne tony zamiast ostrego alarmu.
      [0, 0.24].forEach((delay, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(index === 0 ? 523.25 : 659.25, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + delay + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.22);
        oscillator.connect(gain); gain.connect(ctx.destination);
        oscillator.start(ctx.currentTime + delay);
        oscillator.stop(ctx.currentTime + delay + 0.24);
      });
    } catch {}
  }, [soundEnabled]);

  const requestTrainingNotifications = async () => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        const ctx = audioContextRef.current || new AudioContextClass();
        audioContextRef.current = ctx;
        if (ctx.state === 'suspended') await ctx.resume();
        setSoundEnabled(true);
        try { localStorage.setItem('treniuj_timer_sound', 'on'); } catch {}
        const oscillator = ctx.createOscillator(), gain = ctx.createGain();
        oscillator.frequency.value = 660; gain.gain.value = 0.12;
        oscillator.connect(gain); gain.connect(ctx.destination);
        oscillator.start(); oscillator.stop(ctx.currentTime + 0.12);
      }
      if (!('Notification' in window)) {
        setState(s => ({ ...s, notificationMessage: 'Dźwięk włączony. Ta przeglądarka nie obsługuje powiadomień systemowych.' }));
        return;
      }
      const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      setNotificationPermission(permission);
      setState(s => ({ ...s, notificationMessage: permission === 'granted' ? 'Powiadomienia i dźwięk są gotowe. Możesz wrócić do treningu.' : 'Dźwięk jest włączony. Aby otrzymywać komunikaty systemowe, zezwól na powiadomienia w ustawieniach przeglądarki.' }));
    } catch {
      setState(s => ({ ...s, notificationMessage: 'Nie udało się włączyć dźwięku lub powiadomień. Sprawdź uprawnienia przeglądarki.' }));
    }
  };

  useEffect(() => {
    if (!timerRunning || !timerEndsAt) return;
    const tick = () => {
      const remaining = getRestTimerRemaining(timerEndsAt);
      setTimer(remaining);
      if (remaining === 0) {
        setTimer(0);
        setTimerRunning(false); setTimerEndsAt(null);
        try { localStorage.removeItem('treniuj_rest_timer'); } catch {}
        if (notifiedTimerEnd.current !== timerEndsAt) {
          notifiedTimerEnd.current = timerEndsAt;
          playTimerSound();
          if ('Notification' in window && Notification.permission === 'granted') { try { const notice = new Notification('Tren!uj · przerwa zakończona', { body: 'Czas wrócić do treningu!', tag: 'treniuj-rest-finished', requireInteraction: true }); notice.onclick = () => { window.focus(); notice.close(); }; } catch {} }

        }
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    const onVisible = () => tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [timerRunning, timerEndsAt, playTimerSound]);

  useEffect(() => {
    if (!timerRestoredRef.current || !activeWorkout || hydratedWorkoutIdRef.current !== activeWorkout.id) return;
    try {
      if (pendingTransition) {
        localStorage.setItem('treniuj_rest_timer', JSON.stringify({ endsAt: timerRunning ? timerEndsAt : null, remainingSeconds: timer, running: timerRunning, reset: timerReset, workoutId: activeWorkout?.id || null, pendingTransition }));
      } else {
        localStorage.removeItem('treniuj_rest_timer');
      }
    } catch {}
  }, [timerRunning, timerEndsAt, timer, timerReset, pendingTransition, activeWorkout?.id]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('treniuj_rest_timer') || 'null');
      if (saved?.endsAt && saved.endsAt > Date.now()) {
        setTimerEndsAt(saved.endsAt); setTimer(getRestTimerRemaining(saved.endsAt)); setTimerRunning(true); setTimerReset(false);
      } else if (saved?.endsAt) {
        setTimer(0); setTimerRunning(false); setTimerReset(false);
      } else if (saved && Number(saved.remainingSeconds) > 0) {
        setTimer(Math.max(0, Number(saved.remainingSeconds) || 0)); setTimerRunning(false); setTimerReset(Boolean(saved.reset));
      } else if (saved?.pendingTransition) {
        setTimer(0); setTimerRunning(false); setTimerReset(false);
      } else localStorage.removeItem('treniuj_rest_timer');
    } catch {} finally { timerRestoredRef.current = true; }
  }, []);

  useEffect(() => {
    if (!timerRunning || !('wakeLock' in navigator)) { setWakeLockActive(false); return; }
    let lock;
    let cancelled = false;
    navigator.wakeLock.request('screen').then(value => { if (!cancelled) { lock = value; setWakeLockActive(true); } else value.release(); }).catch(() => setWakeLockActive(false));
    const onVisible = async () => { if (document.visibilityState === 'visible' && !cancelled && !lock) { try { lock = await navigator.wakeLock.request('screen'); setWakeLockActive(true); } catch { setWakeLockActive(false); } } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onVisible); if (lock) lock.release(); setWakeLockActive(false); };
  }, [timerRunning]);

  useEffect(() => {
    if (!activeWorkout || notificationPermission !== 'granted') return;
    const announceBackground = () => {
      if (document.visibilityState === 'hidden') {
        const title = planWorkouts.find(item => item.id === activeWorkout.plan_workout_id)?.name || 'Trening';
        const doneExercises = exercises.filter(item => Array.from({ length: item.sets }, (_, i) => Number(sets[item.id + ':' + (i + 1)] || 0) > 0).every(Boolean) && item.sets > 0).length;
        const doneSets = Object.values(sets).filter(value => Number(value) > 0).length;
        const allSets = exercises.reduce((sum, item) => sum + item.sets, 0);
        try { new Notification('Tren!uj · trening trwa', { body: `${title} · ${doneExercises}/${exercises.length} ćwiczeń · ${doneSets}/${allSets} serii`, tag: 'treniuj-workout-status' }); } catch {}
      }
    };
    document.addEventListener('visibilitychange', announceBackground);
    return () => document.removeEventListener('visibilitychange', announceBackground);
  }, [activeWorkout, notificationPermission, planWorkouts, exercises, sets]);

  useEffect(() => {
    if (!activeWorkout) {
      setAutoPaused(false);
      return;
    }
    if (!autoPauseWorkoutEnabled) {
      if (activeWorkout.session_data?.autoPaused || autoPaused) resumeAutoPausedWorkout();
      return;
    }

    const storageKey = 'treniuj_workout_hidden_' + activeWorkout.id;
    let pauseInFlight = false;
    const clearHiddenMarker = async () => {
      try { localStorage.removeItem(storageKey); } catch {}
      const sessionData = { ...(activeWorkout.session_data || {}), hiddenAt: null };
      const { error } = await sb.from('workouts')
        .update({ session_data: sessionData, updated_at: new Date().toISOString() })
        .eq('id', activeWorkout.id);
      if (!error) setActiveWorkout(current => current ? { ...current, session_data: sessionData } : current);
    };
    const pauseWorkout = async (pauseStartedAt = Date.now()) => {
      if (pauseInFlight || autoPaused) return;
      pauseInFlight = true;
      const pausedRest = pendingTransition && timerRunning && timerEndsAt ? pauseRestTimer(timerEndsAt) : null;
      const persistedTransition = pausedRest ? { ...pendingTransition, remainingSeconds: pausedRest.remainingSeconds } : pendingTransition;
      const sessionData = {
        ...(activeWorkout.session_data || {}),
        hiddenAt: null,
        autoPaused: true,
        pausedAt: new Date(pauseStartedAt).toISOString(),
        ...(persistedTransition ? { pendingTransition: persistedTransition } : {}),
      };
      const { error } = await sb.from('workouts')
        .update({ session_data: sessionData, updated_at: new Date().toISOString() })
        .eq('id', activeWorkout.id);
      if (error) {
        setState(current => ({ ...current, error: 'Nie udało się automatycznie wstrzymać treningu. Sprawdź połączenie.' }));
        pauseInFlight = false;
        return;
      }
      try { localStorage.removeItem(storageKey); } catch {}
      setActiveWorkout(current => current ? { ...current, session_data: sessionData } : current);
      if (pausedRest) {
        setTimer(pausedRest.remainingSeconds); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(false);
        setPendingTransition(persistedTransition);
      }
      setAutoPaused(true);
    };

    const storedAt = (() => {
      try {
        const localHiddenAt = Number(localStorage.getItem(storageKey) || 0);
        const persistedHiddenAt = Number(activeWorkout.session_data?.hiddenAt || 0);
        const pausedAt = Date.parse(activeWorkout.session_data?.pausedAt || '');
        return localHiddenAt || persistedHiddenAt || (activeWorkout.session_data?.autoPaused && Number.isFinite(pausedAt) ? pausedAt : 0);
      } catch {
        const pausedAt = Date.parse(activeWorkout.session_data?.pausedAt || '');
        return Number(activeWorkout.session_data?.hiddenAt || 0) || (activeWorkout.session_data?.autoPaused && Number.isFinite(pausedAt) ? pausedAt : 0);
      }
    })();

    // Po automatycznym wstrzymaniu odliczamy pełne 2 godziny. Timeout
    // jest odtwarzany także po ponownym wejściu na stronę lub przeładowaniu.
    if (activeWorkout.session_data?.autoPaused && storedAt) {
      const remaining = Math.max(0, storedAt + WORKOUT_AUTO_FINISH_MS - Date.now());
      if (autoFinishTimerRef.current) window.clearTimeout(autoFinishTimerRef.current);
      autoFinishTimerRef.current = window.setTimeout(() => finishWorkoutRef.current?.(), remaining);
      setAutoPaused(true);
    } else if (storedAt && shouldAutoPause(storedAt)) {
      const elapsedSinceHidden = Date.now() - storedAt;
      if (elapsedSinceHidden >= WORKOUT_AUTO_PAUSE_MS + WORKOUT_AUTO_FINISH_MS) {
        finishWorkoutRef.current?.();
      } else if (document.visibilityState === 'visible') {
        pauseWorkout(storedAt + WORKOUT_AUTO_PAUSE_MS);
      }
    } else if (storedAt && document.visibilityState === 'visible') {
      clearHiddenMarker();
    }

    const markHidden = (force = false) => {
      if ((!force && document.visibilityState !== 'hidden') || autoPaused || activeWorkout.session_data?.autoPaused) return;
      // pagehide bywa wywoływany, zanim visibilityState zmieni się na hidden.
      // Zachowaj pierwszy moment ukrycia — kolejne zdarzenia nie mogą zerować 10-minutowego odliczania.
      let hiddenAt = 0;
      try {
        hiddenAt = Number(localStorage.getItem(storageKey) || 0);
        if (!hiddenAt) {
          hiddenAt = Date.now();
          localStorage.setItem(storageKey, String(hiddenAt));
        }
      } catch {
        hiddenAt = Date.now();
      }
      const sessionData = { ...(activeWorkout.session_data || {}), hiddenAt };
      // Zaktualizuj też stan lokalny, żeby późniejszy zapis serii/sesji nie nadpisał znacznika.
      setActiveWorkout(current => current?.id === activeWorkout.id
        ? { ...current, session_data: { ...(current.session_data || {}), hiddenAt } }
        : current);
      sb.from('workouts')
        .update({ session_data: sessionData, updated_at: new Date().toISOString() })
        .eq('id', activeWorkout.id);
      if (autoPauseTimerRef.current) window.clearTimeout(autoPauseTimerRef.current);
      autoPauseTimerRef.current = window.setTimeout(() => {
        if (document.visibilityState === 'hidden') pauseWorkout(hiddenAt + WORKOUT_AUTO_PAUSE_MS);
      }, Math.max(0, hiddenAt + WORKOUT_AUTO_PAUSE_MS - Date.now()));
    };

    const checkReturn = () => {
      if (document.visibilityState !== 'visible') return;
      if (autoPauseTimerRef.current) window.clearTimeout(autoPauseTimerRef.current);
      autoPauseTimerRef.current = null;
      let hiddenAt = 0;
      try { hiddenAt = Number(localStorage.getItem(storageKey) || activeWorkout.session_data?.hiddenAt || 0); } catch {}
      if (hiddenAt && Date.now() - hiddenAt >= WORKOUT_AUTO_PAUSE_MS) pauseWorkout(hiddenAt + WORKOUT_AUTO_PAUSE_MS);
      else if (hiddenAt) clearHiddenMarker();
    };

    document.addEventListener('visibilitychange', markHidden);
    document.addEventListener('visibilitychange', checkReturn);
    const pageHideHandler = () => markHidden(true);
    window.addEventListener('pagehide', pageHideHandler);
    if (document.visibilityState === 'hidden') markHidden();

    return () => {
      document.removeEventListener('visibilitychange', markHidden);
      document.removeEventListener('visibilitychange', checkReturn);
      window.removeEventListener('pagehide', pageHideHandler);
      if (autoPauseTimerRef.current) window.clearTimeout(autoPauseTimerRef.current);
      autoPauseTimerRef.current = null;
      if (autoFinishTimerRef.current) window.clearTimeout(autoFinishTimerRef.current);
      autoFinishTimerRef.current = null;
    };
  }, [activeWorkout?.id, activeWorkout?.session_data?.autoPaused, activeWorkout?.session_data?.pausedAt, sb, autoPaused, autoPauseWorkoutEnabled, timerRunning, timerEndsAt, pendingTransition]);

  useEffect(() => {
    const nodes = document.querySelectorAll('.training-success,.training-top');
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target); }
    }), { threshold: 0.12 });
    nodes.forEach(node => { node.classList.add('scroll-reveal'); observer.observe(node); });
    return () => observer.disconnect();
  }, [state.loading, activeWorkout, planWorkouts.length, state.completed]);

  const saveSession = useCallback(async (patch = {}) => {
    if (!activeWorkout) return false;
    while (pendingSetWritesRef.current.size) {
      const pendingWrites = Array.from(pendingSetWritesRef.current.values());
      const results = await Promise.all(pendingWrites);
      if (results.some(result => result === false)) return false;
    }
    const sessionData = {
      ...(activeWorkout.session_data || {}),
      skippedIds: skipped,
      activeExerciseId: exercises[activeIndex]?.id || null,
      restSeconds,
      ...patch,
    };
    const { error } = await sb.from('workouts').update({
      session_data: sessionData,
      note,
      mode,
      updated_at: new Date().toISOString(),
    }).eq('id', activeWorkout.id);
    if (error) {
      setState((s) => ({ ...s, error: 'Nie udało się zapisać zmian. Sprawdź połączenie.' }));
      return false;
    }
    setActiveWorkout((current) => current ? { ...current, session_data: sessionData, note, mode } : current);
    return true;
  }, [activeWorkout, sb, exercises, skipped, activeIndex, restSeconds, note, mode]);

  useEffect(() => {
    if (!activeWorkout || activeWorkout.session_data?.autoPaused || autoPaused || !pendingTransition || pendingTransition.blocked || timerRunning || timer > 0 || busy) return;
    if (restTransitionInFlightRef.current) return;
    restTransitionInFlightRef.current = true;
    advanceAfterRest(pendingTransition).finally(() => { restTransitionInFlightRef.current = false; });
  }, [activeWorkout?.id, activeWorkout?.session_data?.autoPaused, autoPaused, pendingTransition, timerRunning, timer, busy]);

  async function advanceAfterRest(transition) {
    if (!activeWorkout || !transition) return false;
    setBusy(true);
    try {
      const nextExercise = exercises[transition.nextIndex];
      if (!nextExercise) {
        setPendingTransition(null);
        await finishWorkout(sets, true);
        return true;
      }
      const nextRest = getExerciseRestSeconds(nextExercise);
      const saved = await saveSession({ activeExerciseId: nextExercise.id, circuitRound: transition.nextRound, restSeconds: nextRest, pendingTransition: null });
      if (!saved) {
        setPendingTransition({ ...transition, blocked: true });
        setTimer(0); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(true);
        return false;
      }
      setActiveIndex(transition.nextIndex);
      setCircuitRound(transition.nextRound);
      setRestSeconds(nextRest);
      setPendingTransition(null);
      setTimer(0); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(false);
      try { localStorage.removeItem('treniuj_rest_timer'); } catch {}
      return true;
    } finally { setBusy(false); }
  }

  async function retryPendingTransition() {
    if (!activeWorkout || !pendingTransition || busy) return;
    if (!pendingTransition.saveFailed) {
      setPendingTransition(current => current ? { ...current, blocked: false } : current);
      return;
    }
    setBusy(true);
    setState(current => ({ ...current, error: '' }));
    try {
      const transition = { ...pendingTransition, blocked: false, saveFailed: false };
      const saved = await saveSession({
        activeExerciseId: currentExercise?.id || activeWorkout.session_data?.activeExerciseId,
        circuitRound,
        pendingTransition: transition,
        restSeconds: transition.durationSeconds,
      });
      if (!saved) return;
      setPendingTransition(transition);
      const startedTimer = resumeRestTimer(transition.remainingSeconds ?? transition.durationSeconds);
      setTimer(startedTimer.remainingSeconds);
      setTimerEndsAt(startedTimer.endsAt);
      setTimerRunning(startedTimer.running);
      setTimerReset(startedTimer.reset);
    } finally {
      setBusy(false);
    }
  }

  async function confirmCurrentSet() {
    if (!activeWorkout || !currentExercise || busy || setSubmitInFlightRef.current || pendingTransition) return;
    setSubmitInFlightRef.current = true;
    setBusy(true);
    setState(current => ({ ...current, error: '' }));
    try {
      const setNumber = mode === 'circuit' || currentExercise.progression_category === 'nogi' ? circuitRound : currentSetNumber;
      const key = getWorkoutSetKey(currentExercise, setNumber);
      const rawValue = setDrafts[key] ?? sets[key] ?? currentExercise.exercise.reps_min ?? 10;
      const numericValue = Number(rawValue);
      if (rawValue === '' || !Number.isFinite(numericValue) || numericValue <= 0) {
        setState(current => ({ ...current, error: 'Wpisz wynik większy od zera przed zatwierdzeniem serii.' }));
        return;
      }
      const saved = await saveSet(currentExercise, setNumber, rawValue);
      if (!saved) return;
      const updatedSets = { ...sets, [key]: String(Math.trunc(numericValue)) };
      const nextStep = getWorkoutNextStep({ mode, exercises: orderedExercises, index: currentIndex, setNumber, round: circuitRound, skippedIds: skipped });
      if (!nextStep) {
        const remainingDrafts = Object.fromEntries(Object.entries(setDrafts).filter(([draftKey]) => draftKey !== key));
        await finishWorkout(updatedSets, true, remainingDrafts);
        return;
      }
      const needsRest = shouldRestAfterWorkoutStep({ mode, exercises: orderedExercises, index: currentIndex, skippedIds: skipped });
      if (!needsRest) {
        await advanceAfterRest({ nextIndex: nextStep.index, nextRound: nextStep.round });
        return;
      }
      const duration = getExerciseRestSeconds(currentExercise);
      if (duration <= 0) {
        await advanceAfterRest({ nextIndex: nextStep.index, nextRound: nextStep.round });
        return;
      }
      const transition = { nextIndex: nextStep.index, nextRound: nextStep.round, durationSeconds: duration, remainingSeconds: duration, exerciseId: currentExercise.id, setNumber, resultValue: String(Math.trunc(numericValue)) };
      const transitionSaved = await saveSession({ activeExerciseId: currentExercise.id, circuitRound, pendingTransition: transition, restSeconds: duration });
      if (!transitionSaved) {
        const blockedTransition = { ...transition, blocked: true, saveFailed: true };
        setPendingTransition(blockedTransition);
        setRestSeconds(duration);
        setTimer(duration); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(true);
        setState(current => ({ ...current, error: 'Wynik serii zapisany. Nie udało się zapisać przerwy, ponów próbę.' }));
        return;
      }
      setPendingTransition(transition);
      const startedTimer = resumeRestTimer(duration);
      setRestSeconds(duration); setTimer(startedTimer.remainingSeconds); setTimerEndsAt(startedTimer.endsAt); setTimerRunning(startedTimer.running); setTimerReset(startedTimer.reset);
    } finally {
      setBusy(false);
      setSubmitInFlightRef.current = false;
    }
  }

  async function resumeAutoPausedWorkout() {
    if (!activeWorkout || busy) return;
    setBusy(true);
    setState(current => ({ ...current, error: '' }));
    const previousPausedMs = Math.max(0, Number(activeWorkout.session_data?.pausedDurationMs) || 0);
    const pausedAt = Date.parse(activeWorkout.session_data?.pausedAt || '');
    const currentPauseMs = Number.isFinite(pausedAt) ? Math.max(0, Date.now() - pausedAt) : 0;
    const sessionData = {
      ...(activeWorkout.session_data || {}),
      pausedDurationMs: previousPausedMs + currentPauseMs,
      autoPaused: false,
      pausedAt: null,
      hiddenAt: null,
    };
    try {
      const { error } = await sb.from('workouts')
        .update({ session_data: sessionData, updated_at: new Date().toISOString() })
        .eq('id', activeWorkout.id);
      if (error) throw error;
      try { localStorage.removeItem('treniuj_workout_hidden_' + activeWorkout.id); } catch {}
      setActiveWorkout(current => current ? { ...current, session_data: sessionData } : current);
      setAutoPaused(false);
    } catch (error) {
      setState(current => ({ ...current, error: error.message || 'Nie udało się wznowić treningu.' }));
    } finally {
      setBusy(false);
    }
  }

  async function changePlan(planId) {
    if (!planId || busy || activeWorkout) return;
    setBusy(true);
    setState((s) => ({ ...s, error: '' }));
    try {
      const { data: sessionData } = await sb.auth.getSession();
      const user = sessionData.session?.user;
      const [{ data: plan, error: planError }, { error: saveError }] = await Promise.all([
        sb.from('plans').select('id').eq('id', planId).eq('published', true).maybeSingle(),
        sb.from('profiles').update({ active_plan_id: planId }).eq('id', user.id),
      ]);
      if (planError) throw planError;
      if (saveError) throw saveError;
      if (!plan) throw new Error('Ten plan nie jest już dostępny.');
      const { data: workouts, error: workoutsError } = await sb.from('plan_workouts')
        .select('id, name, position, approx_minutes').eq('plan_id', planId).order('position');
      if (workoutsError) throw workoutsError;
      const availableWorkouts = workouts || [];
      let lastCompletedWorkoutId = null;
      if (availableWorkouts.length) {
        const { data: lastCompleted, error: historyError } = await sb.from('workouts')
          .select('plan_workout_id')
          .eq('user_id', user.id)
          .eq('status', 'completed')
          .in('plan_workout_id', availableWorkouts.map((item) => item.id))
          .order('completed_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (historyError) throw historyError;
        lastCompletedWorkoutId = lastCompleted?.plan_workout_id || null;
      }
      setPlanWorkouts(availableWorkouts);
      setSelectedWorkoutId(getNextWorkoutId(availableWorkouts, lastCompletedWorkoutId));
      setState((s) => ({ ...s, planId }));
    } catch (error) {
      setState((s) => ({ ...s, error: error.message || 'Nie udało się zmienić planu.' }));
    } finally { setBusy(false); }
  }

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
        session_data: { circuitRound: 1 },
      }).select('*').single();
      if (error) throw error;
      setActiveWorkout(created);
      setCircuitRound(1);
      setSetDrafts({}); setPendingTransition(null); setTimer(0); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(false);
      await loadExercises(created, false);
    } catch (error) {
      setState((s) => ({ ...s, error: error.message || 'Nie udało się rozpocząć treningu. Sprawdź, czy masz aktywny dostęp.' }));
    } finally {
      setBusy(false);
    }
  }

  async function changeExercise(rowId, exerciseId) {
    if (busy) return;
    const replacement = exerciseOptions.find(item => item.id === exerciseId);
    const previousRow = exercises.find(row => row.id === rowId);
    if (!replacement || !previousRow || !activeWorkout) return;

    // Zachowaj przerwę przypisaną do miejsca w planie. Zmiana ćwiczenia
    // nie powinna przypadkowo skracać np. 2–3 minut do domyślnych 60 sekund.
    const nextRestSeconds = getExerciseRestSeconds(previousRow);
    const updated = exercises.map(row => row.id === rowId ? { ...row, exercise: replacement } : row);
    const exerciseOverrides = { ...(activeWorkout.session_data?.exerciseOverrides || {}), [rowId]: exerciseId };
    const sessionData = { ...(activeWorkout.session_data || {}), exerciseOverrides, restSeconds: nextRestSeconds };

    setExercises(updated);
    setRestSeconds(nextRestSeconds);
    const { error } = await sb.from('workouts')
      .update({ session_data: sessionData, updated_at: new Date().toISOString() })
      .eq('id', activeWorkout.id);

    if (error) {
      setExercises(current => current.map(row => row.id === rowId ? previousRow : row));
      setRestSeconds(getExerciseRestSeconds(previousRow));
      setState(s => ({ ...s, error: 'Nie udało się zapisać zmiany ćwiczenia. Przywrócono poprzednie ćwiczenie.' }));
      return;
    }
    setActiveWorkout(current => current ? { ...current, session_data: sessionData } : current);
  }

  async function saveSet(exercise, setNumber, rawValue) {
    const key = getWorkoutSetKey(exercise, setNumber);
    const mutation = buildWorkoutSetMutation({
      workoutId: activeWorkout?.id,
      planWorkoutExerciseId: exercise.id ?? null,
      exerciseId: exercise.exercise.id,
      setNumber,
      rawValue,
      targetUnit: exercise.exercise.target_unit,
    });
    const nextValue = mutation.kind === 'delete' ? '' : String(mutation.row.reps);
    if (!activeWorkout) return false;

    const previousWrite = pendingSetWritesRef.current.get(key) || Promise.resolve(true);
    const writePromise = previousWrite.catch(() => false).then(async () => {
      let result;
      if (mutation.kind === 'delete') {
        let query = sb.from('workout_sets').delete()
          .eq('workout_id', mutation.filters.workout_id)
          .eq('set_number', mutation.filters.set_number);
        query = mutation.filters.plan_workout_exercise_id == null
          ? query.is('plan_workout_exercise_id', null).eq('exercise_id', mutation.filters.exercise_id)
          : query.eq('plan_workout_exercise_id', mutation.filters.plan_workout_exercise_id);
        result = await query;
      } else if (mutation.kind === 'upsert-unlinked') {
        const existing = await sb.from('workout_sets').select('id')
          .eq('workout_id', mutation.filters.workout_id)
          .is('plan_workout_exercise_id', null)
          .eq('exercise_id', mutation.filters.exercise_id)
          .eq('set_number', mutation.filters.set_number)
          .maybeSingle();
        if (existing.error) {
          result = { error: existing.error };
        } else if (existing.data?.id) {
          result = await sb.from('workout_sets').update({
            reps: mutation.row.reps,
            value_unit: mutation.row.value_unit,
          }).eq('id', existing.data.id);
        } else {
          result = await sb.from('workout_sets').insert(mutation.row);
        }
      } else {
        result = await sb.from('workout_sets').upsert(mutation.row, { onConflict: mutation.onConflict });
      }

      if (result.error) {
        setState(current => ({ ...current, error: 'Nie udało się zapisać serii. Wpisany wynik pozostał w polu, spróbuj ponownie.' }));
        return false;
      }
      setSets(current => ({ ...current, [key]: nextValue }));
      setSetDrafts(current => { const next = { ...current }; delete next[key]; return next; });
      return true;
    }).catch(() => {
      setState(current => ({ ...current, error: 'Nie udało się zapisać serii. Wpisany wynik pozostał w polu, spróbuj ponownie.' }));
      return false;
    });

    pendingSetWritesRef.current.set(key, writePromise);
    try {
      return await writePromise;
    } finally {
      if (pendingSetWritesRef.current.get(key) === writePromise) pendingSetWritesRef.current.delete(key);
    }
  }

  async function toggleSkip(id) {
    if (busy) return;
    const previous = skipped;
    const next = skipped.includes(id) ? skipped.filter((item) => item !== id) : [...skipped, id];
    setBusy(true);
    setSkipped(next);
    try {
      const saved = await saveSession({ skippedIds: next });
      if (!saved) setSkipped(previous);
    } finally {
      setBusy(false);
    }
  }

  finishWorkoutRef.current = () => finishWorkout(null, true, sets);

  async function finishWorkout(setsOverride = null, force = false, draftsOverride = null) {
    if (!activeWorkout || (busy && !force)) return;
    const finalDrafts = draftsOverride || setDrafts;
    const hasUnconfirmedDrafts = Object.entries(finalDrafts).some(([key, value]) => String(value) !== String(sets[key] ?? ''));
    if (hasUnconfirmedDrafts) {
      setState(current => ({ ...current, error: 'Masz niezapisany wynik serii. Zatwierdź go przed zakończeniem treningu.' }));
      return;
    }
    const alreadyCompleting = completionTriggeredRef.current === activeWorkout.id;
    if (alreadyCompleting) return;
    completionTriggeredRef.current = activeWorkout.id;
    const finalSets = setsOverride || sets;
    setBusy(true);
    try {
      while (pendingSetWritesRef.current.size) {
        const pendingWrites = Array.from(pendingSetWritesRef.current.values());
        const results = await Promise.all(pendingWrites);
        if (results.some(result => result === false)) {
          throw new Error('Nie udało się zapisać wszystkich serii. Sprawdź połączenie i spróbuj ponownie.');
        }
      }
      const finishTime = Date.now();
      const durationSessionData = { ...(activeWorkout.session_data || {}) };
      let pauseDurationToAdd = 0;
      if (durationSessionData.autoPaused && durationSessionData.pausedAt) {
        const pausedAtMs = Date.parse(durationSessionData.pausedAt);
        if (Number.isFinite(pausedAtMs)) pauseDurationToAdd = Math.max(0, finishTime - pausedAtMs);
      }
      const duration = calculateWorkoutDurationSeconds(activeWorkout.started_at, finishTime, durationSessionData);
      const completedSessionData = {
        ...durationSessionData,
        pausedDurationMs: (Number(durationSessionData.pausedDurationMs) || 0) + pauseDurationToAdd,
        activeExerciseId: exercises[activeIndex]?.id || null,
        skippedIds: skipped,
        restSeconds,
        circuitRound,
        pendingTransition: null,
        autoPaused: false,
        pausedAt: null,
        hiddenAt: null,
      };
      const { error } = await sb.from('workouts').update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        duration_seconds: duration,
        note,
        mode,
        session_data: completedSessionData,
        updated_at: new Date().toISOString(),
      }).eq('id', activeWorkout.id);
      if (error) throw error;
      const finishedSetCount = Object.values(finalSets).filter((value) => Number(value) > 0).length;
      if (activeWorkout.plan_workout_id) {
        setSelectedWorkoutId(getNextWorkoutId(planWorkouts, activeWorkout.plan_workout_id));
      }
      setCompletionSummary({ workoutId: activeWorkout.id, duration, finishedSetCount });
      setActiveWorkout(null);
      setExercises([]);
      setSets({});
      setSetDrafts({});
      setPendingTransition(null);
      setTimer(0); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(false);
      try { localStorage.removeItem('treniuj_rest_timer'); localStorage.removeItem('treniuj_workout_drafts_' + activeWorkout.id); } catch {}
      setSkipped([]);
      setState((s) => ({ ...s, completed: false }));
    } catch (error) {
      completionTriggeredRef.current = null;
      setState((s) => ({ ...s, error: error.message || 'Nie udało się zakończyć treningu.' }));
    } finally {
      setBusy(false);
    }
  }

  async function abandonWorkout() {
    if (!activeWorkout || busy) return;
    if (!window.confirm('Przerwać trening? Zapisane serie pozostaną w historii, a trening będzie można wznowić.')) return;
    const saved = await saveSession();
    if (!saved) return;
    router.push('/panel/');
  }

  const orderedExercises = exercises;
  const completedSets = Object.values(sets).filter((value) => Number(value) > 0).length;
  const completedExercises = mode === 'circuit'
    ? exercises.filter(item => isCircuitExerciseComplete(orderedExercises, item, sets, skipped)).length
    : exercises.filter(item => skipped.includes(item.id) || (
        Number(item.sets) > 0 &&
        Array.from({ length: Number(item.sets) }, (_, i) => Number(sets[getWorkoutSetKey(item, i + 1)] || 0) > 0).every(Boolean)
      )).length;
  const totalSets = mode === 'circuit'
    ? getCircuitTotalSets(orderedExercises, skipped)
    : exercises.reduce((sum, item) => sum + item.sets, 0);
  const allExercisesDone = orderedExercises.length > 0 && orderedExercises.every(item => mode === 'circuit'
    ? isCircuitExerciseComplete(orderedExercises, item, sets, skipped)
    : skipped.includes(item.id) || Array.from({ length: item.sets }, (_, i) => Number(sets[item.id + ':' + (i + 1)] || 0) > 0).every(Boolean));

  useEffect(() => {
    if (activeWorkout && allExercisesDone && !busy && autoCompletionAttemptedRef.current !== activeWorkout.id) {
      // Keep automatic-attempt tracking separate from finishWorkout's lock.
      // This avoids self-blocking and prevents an endless retry loop on errors.
      autoCompletionAttemptedRef.current = activeWorkout.id;
      finishWorkout();
    }
  }, [activeWorkout?.id, allExercisesDone, busy]);

  async function goToPanelAfterWorkout() {
    if (!completionSummary || busy) return;
    setBusy(true);
    try {
      const { error } = await sb.from('workouts').update({ note, updated_at: new Date().toISOString() }).eq('id', completionSummary.workoutId);
      if (error) throw error;
      router.push('/panel/');
    } catch (error) {
      setState(current => ({ ...current, error: error.message || 'Nie udało się zapisać notatki. Spróbuj ponownie.' }));
    } finally {
      setBusy(false);
    }
  }
  const circuitRounds = Math.max(1, ...orderedExercises.map(item => Number(item.sets) || 1));
  const activeCandidate = orderedExercises[activeIndex];
  const currentExercise = activeCandidate && !skipped.includes(activeCandidate.id) ? activeCandidate : orderedExercises.find((item) => !skipped.includes(item.id));
  const currentIndex = currentExercise ? orderedExercises.findIndex((item) => item.id === currentExercise.id) : -1;
  const currentSetNumber = currentExercise
    ? (mode === 'circuit' || currentExercise.progression_category === 'nogi'
      ? circuitRound
      : Array.from({ length: currentExercise.sets }, (_, index) => index + 1).find(number => !(Number(sets[currentExercise.id + ':' + number]) > 0)) || Math.max(1, currentExercise.sets))
    : 1;
  const displayedRestMin = currentExercise?.rest_min_seconds ?? currentExercise?.exercise?.rest_seconds;
  const displayedRestMax = currentExercise?.rest_max_seconds ?? displayedRestMin;
  const isLastExerciseStep = mode === 'circuit'
    ? !getCircuitNextStep(orderedExercises, currentIndex, circuitRound, skipped)
    : !getWorkoutNextStep({
        mode: 'standard',
        exercises: orderedExercises,
        index: currentIndex,
        setNumber: currentSetNumber,
        round: circuitRound,
        skippedIds: skipped,
      });

  async function goToNextExercise() {
    if (busy || !currentExercise || currentIndex < 0) return;

    let nextIndex = currentIndex + 1;
    let nextRound = circuitRound;
    if (mode === 'circuit') {
      const nextStep = getCircuitNextStep(orderedExercises, currentIndex, circuitRound, skipped);
      if (!nextStep) return;
      nextIndex = nextStep.index;
      nextRound = nextStep.round;
    } else {
      const inLegPair = currentExercise?.progression_category === 'nogi';
      if (inLegPair) {
        const pairStart = getLegPairStart(orderedExercises, currentIndex);
        const pair = orderedExercises.slice(pairStart, pairStart + 2);
        const roundsInPair = Math.max(1, ...pair.map(item => Number(item.sets) || 1));
        if (currentIndex === pairStart) nextIndex = pairStart + 1;
        else if (circuitRound < roundsInPair) { nextIndex = pairStart; nextRound = circuitRound + 1; }
        else { nextIndex = pairStart + 2; nextRound = 1; }
      }
    }
    const next = orderedExercises[nextIndex];
    if (!next) return;

    // Wartość reps_min jest wyświetlana jako domyślna. Zapisz ją jako wynik,
    // jeśli użytkownik przechodzi dalej bez ręcznej zmiany pola.
    while (pendingSetWritesRef.current.size) {
      const results = await Promise.all(Array.from(pendingSetWritesRef.current.values()));
      if (results.some(result => result === false)) return;
    }

    const rest = getExerciseRestSeconds(next);
    setBusy(true);
    setState(current => ({ ...current, error: '' }));
    const savedSession = await saveSession({ activeExerciseId: next.id, circuitRound: nextRound, restSeconds: rest });
    if (savedSession) {
      setActiveIndex(nextIndex);
      setCircuitRound(nextRound);
      setRestSeconds(rest);
    }
    setBusy(false);
  }

  if (state.loading) return <AuthShell wide><p className="hint">Ładuję trening…</p></AuthShell>;
  if (state.locked) return <AuthShell wide><div className="training-card"><h1>Trening jest zablokowany</h1><p className="hint">Udostępnię Ci treningi po wykupieniu dostępu. Po zakupie zaloguj się na ten sam adres e-mail, którego użyłeś podczas zakupu, a następnie odśwież tę stronę.</p>{checkoutUrl ? <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp, 89 zł / 365 dni</a> : <p className="hint">Link do płatności jest chwilowo niedostępny.</p>}<p><Link href="/panel/">Wróć do panelu</Link></p></div></AuthShell>;

  return (
    <AuthShell wide hideBrand={Boolean(activeWorkout)}>
      <div className={`training-top${activeWorkout ? " training-top-active" : ""}`}>
        {!activeWorkout && <Link className="training-setup-back" href="/panel/"><span aria-hidden="true">←</span> Panel</Link>}
      </div>

      {state.error && <div className="msg err" role="alert">{state.error}</div>}
      {autoPaused && activeWorkout && (
        <div className="training-pause-overlay" role="dialog" aria-modal="true" aria-labelledby="training-paused-title">
          <div className="training-pause-card">
            <div className="training-pause-icon" aria-hidden="true">Ⅱ</div>
            
            <h2 id="training-paused-title">Trening został wstrzymany</h2>
            <p className="hint">Twoje serie zostały zapisane. Możesz kontynuować trening od miejsca, w którym skończyłeś.</p>
            {state.error && <div className="msg err" role="alert" style={{ margin: '0 0 14px', textAlign: 'left' }}>{state.error}</div>}
            <div className="training-pause-actions">
              <button className="btn" type="button" onClick={resumeAutoPausedWorkout} disabled={busy}>{busy ? 'Wznawiam…' : 'Kontynuuj trening'}</button>
              <button className="btn ghost" type="button" onClick={finishWorkout} disabled={busy}>{busy ? 'Zapisuję…' : 'Zakończ trening'}</button>
            </div>
          </div>
        </div>
      )}

      {completionSummary && (
        <div role="dialog" aria-modal="true" aria-labelledby="training-complete-title" style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(20,20,24,.58)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', boxSizing: 'border-box', padding: 'max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))', overflow: 'hidden', overscrollBehavior: 'none' }}>
          <section className="training-card" style={{ width: 'min(560px, 100%)', maxHeight: 'calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', margin: '0 auto', textAlign: 'left' }}>
            <div style={{ textAlign: 'center', padding: '12px 0 20px' }}>
              <div aria-hidden="true" style={{ width: 64, height: 64, borderRadius: '50%', background: '#FCE7F1', color: '#EC2785', display: 'grid', placeItems: 'center', fontSize: 30, margin: '0 auto 14px' }}>🏆</div>
              <h2 id="training-complete-title">Trening ukończony!</h2>
              <p className="hint">Świetna robota! Kolejny trening za Tobą.</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, marginBottom: 22 }}>
              <div style={{ background: 'var(--surface-secondary, #f5f5f7)', borderRadius: 14, padding: 18, textAlign: 'center' }}><strong style={{ display: 'block', fontSize: 28 }}>{completionSummary.finishedSetCount}</strong><span className="hint">Wykonane serie</span></div>
              <div style={{ background: 'var(--surface-secondary, #f5f5f7)', borderRadius: 14, padding: 18, textAlign: 'center' }}><strong style={{ display: 'block', fontSize: 28 }}>{fmtTime(completionSummary.duration)}</strong><span className="hint">Czas treningu</span></div>
            </div>
            <label htmlFor="training-completion-note" style={{ display: 'block', fontWeight: 600, marginBottom: 9 }}>Notatka do treningu <span className="hint" style={{ fontWeight: 400 }}>(opcjonalnie)</span></label>
            <textarea id="training-completion-note" rows="4" value={note} onChange={event => setNote(event.target.value)} placeholder="Jak się dziś czułeś? Co chcesz zapamiętać?" style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', borderRadius: 14, padding: 14, border: '1px solid #dedee5', font: 'inherit', marginBottom: 18 }} />
            <button type="button" className="btn" style={{ width: '100%' }} disabled={busy} onClick={goToPanelAfterWorkout}>{busy ? 'Zapisuję…' : 'Przejdź do panelu'}</button>
          </section>
        </div>
      )}

      {!activeWorkout && (
        <section className="training-card training-setup-card">
          <div className="training-setup-heading"><h2>Wybierz trening</h2></div>
          {availablePlans.length > 0 && <div className="training-mode training-plan-length"><label htmlFor={availablePlans.length > 1 ? 'plan-choice' : undefined}>Wybrany plan</label>{availablePlans.length > 1 ? <select id="plan-choice" value={state.planId || ''} disabled={busy} onChange={(e) => changePlan(e.target.value)}>{availablePlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select> : <strong className="training-single-plan">{availablePlans[0].name}</strong>}</div>}
          {availablePlans.length === 0 && <p className="hint">Nie ma obecnie opublikowanego planu.</p>}
          <details className="training-level-settings">
            <summary><span className="training-level-summary"><strong>Poziom ćwiczeń</strong><small>Ustaw swoje warianty dla podciągania, pompek, nóg i brzucha</small></span></summary>
            <div className="training-level-intro"><p className="hint">Wybierz aktualny najtrudniejszy wariant, który potrafisz wykonać. Plan dobierze łatwiejsze wersje tam, gdzie przewiduje to trening.</p></div>
            <div className="training-level-grid">
            {[
              ['podciaganie','Podciąganie','progression_pullup_id'],
              ['pompki','Pompki','progression_pushup_id'],
              ['nogi','Nogi','progression_legs_id'],
              ['brzuch','Brzuch','progression_abs_id'],
            ].map(([category,label,field]) => <label className="training-level-field" key={field}><span>{label}</span>
              <select value={progressionPrefs[field] || DEFAULT_PROGRESSION[field]} onChange={async e => {
                const value=e.target.value;
                const next={...progressionPrefs,[field]:value};
                setProgressionPrefs(next);
                const {data:{user}}=await sb.auth.getUser();
                if(user){const {error}=await sb.from('profiles').update({[field]:value}).eq('id',user.id);if(error)setState(s=>({...s,error:'Nie udało się zapisać wybranego poziomu.'}));}
              }}>
                {(PROGRESSION_IDS[category] || []).map((id, index) => {const item=exerciseOptions.find(x=>x.id===id);return item?<option key={id} value={id}>{category === 'brzuch' ? `${index + 1}. ` : ''}{item.name}</option>:null;})}
              </select>
            </label>)}
            </div>
          </details>
          
          <div className="training-section-label"><h3>Wybierz dzień</h3><span>Plan treningowy</span></div>
          {planWorkouts.length ? (
            <>
              <div className="training-choice-list">
                {planWorkouts.map((item) => (
                  <button key={item.id} type="button" className={'training-choice' + (selectedWorkoutId === item.id ? ' selected' : '')} onClick={() => setSelectedWorkoutId(item.id)}>
                    <span><strong>{item.name}</strong></span>
                    <span className="training-radio">{selectedWorkoutId === item.id ? '✓' : ''}</span>
                  </button>
                ))}
              </div>
              {selectedWorkoutId && <details className="training-preview"><summary className="training-preview-summary"><span className="training-preview-copy"><strong>Podgląd ćwiczeń</strong><small>{previewLoading ? 'Ładowanie listy…' : (previewExercises.length ? previewExercises.length + ' ćwiczeń w tym treningu' : 'Sprawdź, co zawiera trening')}</small></span><span className="training-preview-time">{planWorkouts.find(x=>x.id===selectedWorkoutId)?.approx_minutes || ', '} min</span><span className="training-preview-chevron" aria-hidden="true">⌄</span></summary>{previewLoading ? <p className="hint">Ładuję ćwiczenia…</p> : previewExercises.length ? <ol>{previewExercises.map((row,i)=><li key={row.id}><span>{String(i+1).padStart(2,'0')}</span><div><strong>{row.exercise?.name || 'Ćwiczenie'}</strong></div></li>)}</ol> : <p className="hint">Nie dodano jeszcze ćwiczeń do tej jednostki.</p>}</details>}
              <div className="training-mode-picker" role="group" aria-label="Wybierz tryb treningu">
                <button type="button" className={'training-mode-option' + (mode === 'standard' ? ' is-selected' : '')} aria-pressed={mode === 'standard'} onClick={() => setMode('standard')}>
                  <span className="training-mode-icon" aria-hidden="true"><span /></span>
                  <span><strong>Standardowy</strong></span>
                  {mode === 'standard' && <span className="training-mode-check" aria-hidden="true">✓</span>}
                </button>
                <button type="button" className={'training-mode-option' + (mode === 'circuit' ? ' is-selected' : '')} aria-pressed={mode === 'circuit'} onClick={() => setMode('circuit')}>
                  <span className="training-mode-icon training-mode-icon-circuit" aria-hidden="true"><span /><span /></span>
                  <span><strong>Obwodowy</strong></span>
                  {mode === 'circuit' && <span className="training-mode-check" aria-hidden="true">✓</span>}
                </button>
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
            <div className="training-session-head training-session-head-compact">
              <Link className="training-back-link" href="/panel/"><span aria-hidden="true">←</span> Wróć do panelu</Link>
              <span className="training-progress">{completedExercises}/{orderedExercises.length} ćwiczeń</span>
            </div>
            <div className="training-progress-track"><span style={{ width: (orderedExercises.length ? Math.min(100, completedExercises / orderedExercises.length * 100) : 0) + '%' }} /></div>
            {currentExercise ? (
              <div className="training-exercise">
                <div className="training-exercise-head training-exercise-head-compact">
                  <div className="training-media" aria-label={'Grafiki ćwiczenia: ' + currentExercise.exercise.name}>
                    {currentExercise.exercise.photo1_url && <img src={currentExercise.exercise.photo1_url} alt={currentExercise.exercise.name + ', pozycja początkowa'} loading="eager" />}
                    {currentExercise.exercise.photo2_url && <img src={currentExercise.exercise.photo2_url} alt={currentExercise.exercise.name + ', pozycja końcowa'} loading="eager" />}
                    {!currentExercise.exercise.photo1_url && !currentExercise.exercise.photo2_url && <div className="training-media-empty">Grafiki tego ćwiczenia będą dostępne wkrótce.</div>}
                  </div>
                  <div className="training-exercise-title-row">
                    <h3 className="training-exercise-title">{currentExercise.exercise.name}</h3>
  
                  </div>
                  <div className="training-exercise-stats training-exercise-stats-compact">
                    <span><strong>{mode === 'circuit' ? getCircuitPairRounds(orderedExercises, currentIndex) : currentExercise.sets}</strong> {mode === 'circuit' ? 'rund' : 'serii'}</span>
                    <span><strong>{currentExercise.exercise.reps_min}–{currentExercise.exercise.reps_max}</strong> {currentExercise.exercise.target_unit === 'seconds' ? 'sek.' : 'powt.'}</span>
                  </div>
                  {mode === 'circuit' && <p className="hint" style={{ margin: '8px 0 0' }}>Obwód {Math.floor(currentIndex / 2) + 1} · Runda {circuitRound}/{getCircuitPairRounds(orderedExercises, currentIndex)}</p>}
                </div>

<div className="training-action-row" aria-label="Opcje ćwiczenia">
                  <button type="button" className="training-plan-button" disabled={Boolean(pendingTransition)} onClick={() => setShowExerciseList(true)} aria-label="Zobacz plan ćwiczeń">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></svg>
                    <span>Zobacz plan</span>
                    <small>{orderedExercises.length} ćwiczeń</small>
                  </button>
                  <details className="training-action-item">
                    <summary className="training-action-button">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4L19 12 7 4.8Z" /></svg>
                      <span>Technika</span>
                    </summary>
                    <div className="training-action-content">
                      {currentExercise.exercise.technique ? <div className="training-technique"><strong>Technika</strong><p>{currentExercise.exercise.technique}</p></div> : <p className="hint">Brak opisu techniki dla tego ćwiczenia.</p>}
                      {currentExercise.exercise.video_url && <button type="button" className="exercise-video" onClick={() => { const src = getYouTubeEmbedUrl(currentExercise.exercise.video_url); if (src) setActiveVideo({ title: currentExercise.exercise.name, src }); }}>▶ Obejrzyj film instruktażowy</button>}
                    </div>
                  </details>
                  <details className="training-action-item">
                    <summary className="training-action-button">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15l-3.5-3.5M20 17H5l3.5 3.5" /><path d="M16 3.5 19.5 7 16 10.5M8 13.5 4.5 17 8 20.5" /></svg>
                      <span>Zmień ćwiczenie</span>
                    </summary>
                    <div className="training-action-content">
                      <label className="training-exercise-change"><span className="training-exercise-change-title">Wybierz inny wariant</span><select aria-label="Wybierz inne ćwiczenie" value={currentExercise.exercise.id} disabled={busy || Boolean(pendingTransition)} onChange={e => changeExercise(currentExercise.id, e.target.value)}><option value={currentExercise.exercise.id}>{currentExercise.exercise.name} · aktualne</option>{sortCoreExercises(exerciseOptions.filter(item => item.category_id && item.category_id === currentExercise.exercise.category_id && item.id !== currentExercise.exercise.id)).map(item => <option key={item.id} value={item.id}>{getCoreExerciseNumber(item.id) ? `${getCoreExerciseNumber(item.id)}. ` : ''}{item.name}</option>)}</select></label>
                      
                    </div>
                  </details>
                </div>

                {pendingTransition && <div className="training-rest-overlay"><section className="training-rest-panel" role="dialog" aria-modal="true" aria-label="Odpoczynek między seriami">
                  <div className="training-rest-heading">
                    <div><span className="training-rest-eyebrow">ODPOCZYNEK</span><strong>{fmtTime(timer)}</strong></div>
                    <span className="training-rest-duration">z {fmtTime(pendingTransition.durationSeconds ?? restSeconds)}</span>
                  </div>
                  <div className="training-rest-progress" role="progressbar" aria-label="Pozostały czas przerwy" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0, Math.min(100, (timer / Math.max(1, Number(pendingTransition.durationSeconds ?? restSeconds) || 1)) * 100)))}><span style={{width: Math.max(0, Math.min(100, (timer / Math.max(1, Number(pendingTransition.durationSeconds ?? restSeconds) || 1)) * 100)) + '%'}} /></div>
                  <div className="training-rest-controls">
                    <button type="button" className="training-rest-control-primary" disabled={busy || (!timerRunning && timer <= 0)} onClick={() => {
                      if (timerRunning) {
                        const pausedTimer = pauseRestTimer(timerEndsAt);
                        setTimer(pausedTimer.remainingSeconds); setTimerRunning(false); setTimerEndsAt(null); setTimerReset(pausedTimer.reset);
                        const paused = { ...pendingTransition, remainingSeconds: pausedTimer.remainingSeconds };
                        setPendingTransition(paused); saveSession({ pendingTransition: paused, restSeconds });
                      } else {
                        const resumedTimer = resumeRestTimer(timer);
                        setTimer(resumedTimer.remainingSeconds); setTimerEndsAt(resumedTimer.endsAt); setTimerRunning(resumedTimer.running); setTimerReset(resumedTimer.reset);
                      }
                    }}>{timerRunning ? 'Pauza' : 'Wznów'}</button>
                    <button type="button" className="training-rest-control-secondary" disabled={busy || pendingTransition.saveFailed} onClick={() => {
                      setRestTimeDraft(String(Math.max(0, Number(pendingTransition.durationSeconds ?? restSeconds) || 0)));
                      setShowRestTimeEditor(value => !value);
                    }}>Zmień czas</button>
                    {pendingTransition?.blocked && <button type="button" className="training-rest-control-secondary" disabled={busy} onClick={retryPendingTransition}>{pendingTransition.saveFailed ? 'Ponów zapis' : 'Ponów przejście'}</button>}
                  </div>
                  {showRestTimeEditor && <div className="training-rest-time-edit">
                    <label htmlFor="training-rest-seconds">Czas przerwy (sekundy)</label>
                    <div><input id="training-rest-seconds" type="number" inputMode="numeric" min="0" max="3600" value={restTimeDraft} onChange={event => setRestTimeDraft(event.target.value)} />
                    <button type="button" className="btn small" disabled={busy || restTimeDraft === '' || !Number.isFinite(Number(restTimeDraft)) || Number(restTimeDraft) < 0 || Number(restTimeDraft) > 3600} onClick={async () => {
                      const seconds = Math.trunc(Number(restTimeDraft));
                      const updated = { ...pendingTransition, durationSeconds: seconds, remainingSeconds: seconds };
                      setRestSeconds(seconds); setPendingTransition(updated); setTimer(seconds); setTimerEndsAt(null); setTimerRunning(false); setTimerReset(true);
                      const saved = await saveSession({ pendingTransition: updated, restSeconds: seconds });
                      if (saved) {
                        if (seconds > 0) {
                          const started = resumeRestTimer(seconds);
                          setTimer(started.remainingSeconds); setTimerEndsAt(started.endsAt); setTimerRunning(started.running); setTimerReset(started.reset);
                        }
                        setShowRestTimeEditor(false);
                      }
                    }}>Zapisz czas</button></div>
                  </div>}
                  <div className="training-rest-skip-wrap">
                    <button type="button" className="training-rest-skip" disabled={busy || pendingTransition.saveFailed || pendingTransition.blocked} onClick={() => advanceAfterRest(pendingTransition)}>
                      Pomiń przerwę
                    </button>
                  </div>
                  <div className="training-rest-result">
                    <div className="training-rest-result-heading"><strong>Zmień ilość powtórzeń</strong><span>Seria {pendingTransition.setNumber || Math.max(1, currentSetNumber - 1)}</span></div>
                    <div className="training-rest-result-value">
                      <strong>{pendingTransition.resultValue ?? sets[(pendingTransition.exerciseId || currentExercise.id) + ':' + (pendingTransition.setNumber || Math.max(1, currentSetNumber - 1))] ?? ', '}</strong>
                      <span>{currentExercise.exercise.target_unit === 'seconds' ? 'sek.' : 'powt.'}</span>
                      <button type="button" className="training-rest-control-secondary" disabled={busy || pendingTransition.saveFailed} onClick={() => {
                        const exerciseId = pendingTransition.exerciseId || currentExercise.id;
                        const setNumber = pendingTransition.setNumber || Math.max(1, currentSetNumber - 1);
                        const key = exerciseId + ':' + setNumber;
                        setRestResultDraft(String(pendingTransition.resultValue ?? sets[key] ?? ''));
                        setEditingRestResult(value => !value);
                      }}>{editingRestResult ? 'Anuluj' : 'Zmień wynik'}</button>
                    </div>
                    {editingRestResult && <div className="training-rest-result-edit">
                      <input type="number" inputMode="numeric" min="1" max="1000" aria-label="Poprawiony wynik serii" value={restResultDraft} onChange={event => setRestResultDraft(event.target.value)} />
                      <button type="button" className="btn small" disabled={busy || restResultDraft === '' || !Number.isFinite(Number(restResultDraft)) || Number(restResultDraft) <= 0} onClick={async () => {
                        const exercise = exercises.find(item => item.id === (pendingTransition.exerciseId || currentExercise.id));
                        const setNumber = pendingTransition.setNumber || Math.max(1, currentSetNumber - 1);
                        if (!exercise) return;
                        setBusy(true);
                        const saved = await saveSet(exercise, setNumber, restResultDraft);
                        if (saved) {
                          const updated = { ...pendingTransition, resultValue: String(Math.trunc(Number(restResultDraft))) };
                          setPendingTransition(updated);
                          await saveSession({ pendingTransition: updated });
                          setEditingRestResult(false);
                        }
                        setBusy(false);
                      }}>Zapisz wynik</button>
                    </div>}
                  </div>
                </section></div>}

                                <div className="training-sets">
                  <h4 className="training-sets-title">Wyniki serii</h4>
                  {Array.from({ length: 1 }, () => {
                    const setNumber = currentSetNumber;
                    const key = currentExercise.id + ':' + setNumber;
                    return (
                      <div className="training-set-row" key={key}>
                        <span>{mode === 'circuit' ? 'Runda ' : 'Seria '}{setNumber}</span>
                        {previousSets[currentExercise.id + ':' + currentExercise.exercise.id + ':' + setNumber] && (
                          <span className="training-previous-result">
                            Ostatnio: {previousSets[currentExercise.id + ':' + currentExercise.exercise.id + ':' + setNumber].reps}
                            {currentExercise.exercise.target_unit === 'seconds' ? ' s' : ' powt.'}
                          </span>
                        )}
                        <button disabled={busy || Number(setDrafts[key] ?? sets[key] ?? currentExercise.exercise.reps_min ?? 10) <= 0} aria-label={currentExercise.exercise.target_unit === 'seconds' ? 'Zmniejsz czas' : 'Zmniejsz powtórzenia'} onClick={() => setSetDrafts(current => ({ ...current, [key]: String(Math.max(0, Number(current[key] ?? sets[key] ?? currentExercise.exercise.reps_min ?? 10) - 1)) }))}>−</button>
                        <input disabled={busy || Boolean(pendingTransition)} aria-label={(currentExercise.exercise.target_unit === 'seconds' ? 'Czas w serii ' : 'Powtórzenia w serii ') + setNumber} type="number" inputMode="numeric" step="1" min="0" max="1000" value={setDrafts[key] ?? sets[key] ?? currentExercise.exercise.reps_min ?? 10} onChange={(e) => setSetDrafts(current => ({ ...current, [key]: e.target.value }))} />
                        <button disabled={busy || Boolean(pendingTransition) || Number(setDrafts[key] ?? sets[key] ?? currentExercise.exercise.reps_min ?? 10) >= 1000} aria-label={currentExercise.exercise.target_unit === 'seconds' ? 'Zwiększ czas' : 'Zwiększ powtórzenia'} onClick={() => setSetDrafts(current => ({ ...current, [key]: String(Math.min(1000, Number(current[key] ?? sets[key] ?? currentExercise.exercise.reps_min ?? 10) + 1)) }))}>+</button>
                        <span className="training-rep-label">{currentExercise.exercise.target_unit === 'seconds' ? 'sek.' : 'powt.'}</span>
                      </div>
                    );
                  })}
                </div>

                

                <div className="training-navigation training-navigation-actions">
                  <button type="button" className="training-skip training-skip-nav" disabled={busy || Boolean(pendingTransition)} onClick={() => toggleSkip(currentExercise.id)}>Pomiń ćwiczenie</button>
                  <button type="button" className="btn training-finish-set" disabled={busy || Boolean(pendingTransition)} onClick={confirmCurrentSet}>{busy ? 'Zapisywanie…' : 'Zakończ serię i przejdź do przerwy'}</button>
                </div>
                {allExercisesDone && <button type="button" className="btn" disabled={busy} onClick={() => { completionTriggeredRef.current = null; finishWorkout(); }}>Ponów zakończenie treningu</button>}
              </div>
            ) : <p className="hint">Nie ma już ćwiczeń do wykonania. Możesz zakończyć trening.</p>}

          </section>

        </div>
      )}

      {showExerciseList && activeWorkout && typeof document !== 'undefined' && createPortal((

        <div className="training-exercise-modal" role="presentation" onClick={() => setShowExerciseList(false)}>
          <section className="training-exercise-modal-card" role="dialog" aria-modal="true" aria-labelledby="training-exercise-modal-title" onClick={(event) => event.stopPropagation()}>
            <div className="training-exercise-modal-head">
              <div><h2 id="training-exercise-modal-title">Lista ćwiczeń</h2></div>
              <button type="button" className="training-exercise-modal-close" onClick={() => setShowExerciseList(false)} aria-label="Zamknij listę">×</button>
            </div>
            <ol className={'training-exercise-modal-list' + (mode === 'circuit' ? ' is-circuit' : '')}>
              {orderedExercises.map((item, index) => {
                const isDone = mode === 'circuit'
                  ? isCircuitExerciseComplete(orderedExercises, item, sets, skipped)
                  : Array.from({length:item.sets},(_,i)=>Number(sets[item.id+':'+(i+1)]||0)>0).every(Boolean) && item.sets>0;
                const isCurrent = currentExercise?.id === item.id;
                const isExpanded = expandedExerciseId === item.id;
                return <li key={item.id}>
                  <div className={"training-exercise-modal-row" + (isCurrent ? " is-current" : "")}>
                    <button type="button" disabled={busy} className={'training-exercise-modal-select ' + (isCurrent ? 'is-current ' : '') + (skipped.includes(item.id) ? 'is-skipped ' : '')} onClick={() => {
                      if (isCurrent) { setShowExerciseList(false); return; }
                      setPendingExerciseChange({ item, index });
                    }}>
                      <span className="training-exercise-modal-number">{isDone ? '✓' : index+1}</span>
                      <span className="training-exercise-modal-name"><strong>{item.exercise.name}</strong></span>
                      {isCurrent ? <span className="training-exercise-modal-status">Teraz</span> : isDone ? <span className="training-exercise-modal-done">Gotowe</span> : null}
                    </button>
                    <button type="button" className="training-exercise-modal-expand" aria-label={(isExpanded ? 'Zwiń' : 'Rozwiń') + ' szczegóły: ' + item.exercise.name} aria-expanded={isExpanded} onClick={() => setExpandedExerciseId(isExpanded ? null : item.id)}>
                      <span aria-hidden="true">{isExpanded ? '⌄' : '›'}</span>
                    </button>
                  </div>
                  {isExpanded && <div className="training-exercise-modal-details">
                    <span><strong>{mode === 'circuit' ? getCircuitPairRounds(orderedExercises, index) : item.sets}</strong> {mode === 'circuit' ? 'rund' : (item.sets === 1 ? 'seria' : 'serie')}</span>
                    <span><strong>{item.exercise.reps_min}–{item.exercise.reps_max}</strong> {item.exercise.target_unit === 'seconds' ? 'sekund' : 'powtórzeń'}</span>
                  </div>}
                </li>;
              })}
            </ol>
          </section>
        </div>
      ), document.body)}

      {pendingExerciseChange && activeWorkout && typeof document !== 'undefined' && createPortal((
        <div className="training-exercise-confirm-backdrop" role="presentation" style={{ zIndex: 10060 }} onClick={() => setPendingExerciseChange(null)}>
          <section className="training-exercise-confirm" role="dialog" aria-modal="true" aria-labelledby="training-exercise-confirm-title" onClick={event => event.stopPropagation()}>
            <h2 id="training-exercise-confirm-title">Zmienić ćwiczenie?</h2>
            <p>Czy na pewno chcesz przejść do ćwiczenia <strong>{pendingExerciseChange.item.exercise.name}</strong>?</p>
            <div className="training-exercise-confirm-actions">
              <button type="button" className="btn ghost small" disabled={busy} onClick={() => setPendingExerciseChange(null)}>Anuluj</button>
              <button type="button" className="btn small" disabled={busy} onClick={async () => {
                if (!pendingExerciseChange || busy) return;
                const { item, index } = pendingExerciseChange;
                const nextRound = mode === 'circuit' && Math.floor(index / 2) !== Math.floor(currentIndex / 2) ? 1 : circuitRound;
                const rest = getExerciseRestSeconds(item);
                setBusy(true);
                setState(current => ({ ...current, error: '' }));
                setActiveIndex(index);
                setCircuitRound(nextRound);
                setRestSeconds(rest);
                const saved = await saveSession({ activeExerciseId: item.id, circuitRound: nextRound, restSeconds: rest });
                setBusy(false);
                if (saved) {
                  setPendingExerciseChange(null);
                  setShowExerciseList(false);
                }
              }}>Tak</button>
            </div>
          </section>
        </div>
      ), document.body)}

      {activeVideo && typeof document !== 'undefined' && createPortal((
        <div role="dialog" aria-modal="true" aria-label="Film instruktażowy" onClick={() => setActiveVideo(null)} style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div onClick={event => event.stopPropagation()} style={{ position: 'relative', height: 'min(88dvh, 760px)', width: 'auto', aspectRatio: '9 / 16', maxWidth: 'calc(100vw - 32px)', background: '#000', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 20px 70px rgba(0,0,0,.45)' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '14px 16px', color: '#fff', background: 'linear-gradient(rgba(0,0,0,.7), transparent)' }}>
              <strong style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeVideo.title}</strong>
              <button type="button" onClick={() => setActiveVideo(null)} aria-label="Zamknij film" style={{ flex: '0 0 auto', width: '36px', height: '36px', borderRadius: '50%', border: '1px solid rgba(255,255,255,.35)', background: 'rgba(0,0,0,.35)', color: '#fff', fontSize: '26px', cursor: 'pointer', lineHeight: 1 }}>×</button>
            </div>
            <iframe src={activeVideo.src} title={activeVideo.title} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
          </div>
        </div>
      ), document.body)}
    </AuthShell>
  );
}