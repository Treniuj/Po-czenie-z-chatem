'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { ONBOARDING_PATHS, validateBaseline } from '../../lib/training-onboarding.mjs';
import { signExerciseMediaRows } from '../../lib/exercise-media';
import { sortCoreExercises } from '../../lib/core-exercise-order.mjs';

export default function StartTreninguPage() {
  const router = useRouter();
  const sb = useMemo(() => getSupabase(), []);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pullups, setPullups] = useState('');
  const [pushups, setPushups] = useState('');
  const [coreReps, setCoreReps] = useState('');
  const [coreExercises, setCoreExercises] = useState([]);
  const [exerciseDetails, setExerciseDetails] = useState([]);
  const [coreExerciseId, setCoreExerciseId] = useState('');
  const [pullupVariant, setPullupVariant] = useState(ONBOARDING_PATHS.pullup[5].id);
  const [pushupVariant, setPushupVariant] = useState(ONBOARDING_PATHS.pushup[4].id);
  const [userId, setUserId] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session?.user) { router.replace('/logowanie/'); return; }
        const user = session.user;
        const { data: adminRow, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
        if (adminError) throw adminError;
        if (!adminRow) {
          const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
          if (syncError) throw new Error('Nie udało się potwierdzić płatności. Odśwież stronę i spróbuj ponownie.');
          const { data: accessRows, error: accessError } = await sb.from('access_periods').select('starts_at,ends_at').eq('user_id', user.id).order('ends_at', { ascending: false }).limit(10);
          if (accessError) throw accessError;
          const now = Date.now();
          const active = (accessRows || []).some(row => new Date(row.starts_at).getTime() <= now && new Date(row.ends_at).getTime() > now);
          if (!active) { router.replace('/panel/'); return; }
        }
        const { data: profile, error: profileError } = await sb.from('profiles')
          .select('onboarding_completed_at,progression_pullup_id,progression_pushup_id')
          .eq('id', user.id).maybeSingle();
        if (profileError) throw profileError;
        if (profile?.onboarding_completed_at) { router.replace('/panel/'); return; }
        if (!profile) throw new Error('Nie znaleźliśmy profilu użytkownika. Wyloguj się i zaloguj ponownie.');
        const { data: coreRows, error: coreError } = await sb.from('exercises')
          .select('id,name,technique,photo1_url,photo2_url,video_url,category:categories(name)')
          .eq('published', true).order('name');
        if (coreError) throw coreError;
        if (cancelled) return;
        const publishedExercises = await signExerciseMediaRows(sb, coreRows || []);
        const availableCore = sortCoreExercises(publishedExercises.filter(item => item.category?.name === 'Brzuch'));
        setExerciseDetails(publishedExercises);
        setCoreExercises(availableCore);
        setCoreExerciseId(availableCore[0]?.id || '');
        setUserId(user.id);
        setPullupVariant(profile.progression_pullup_id || ONBOARDING_PATHS.pullup[5].id);
        setPushupVariant(profile.progression_pushup_id || ONBOARDING_PATHS.pushup[4].id);
      } catch (e) {
        if (!cancelled) setError(e.message || 'Nie udało się przygotować testu początkowego.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [router, sb]);

  function getVideoEmbed(url) {
    try {
      const parsed = new URL(url);
      const parts = parsed.pathname.split('/').filter(Boolean);
      const id = parsed.hostname.includes('youtu.be') ? parts[0] : parsed.searchParams.get('v') || (['shorts', 'embed'].includes(parts[0]) ? parts[1] : null);
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    } catch { return null; }
  }

  function Technique({ exerciseId, fallback }) {
    const exercise = exerciseDetails.find(item => item.id === exerciseId);
    const video = exercise?.video_url ? getVideoEmbed(exercise.video_url) : null;
    return <details className="onboarding-technique">
      <summary>Obejrzyj technikę ćwiczenia</summary>
      <p>{exercise?.technique || fallback}</p>
      {video && <div className="onboarding-video"><iframe src={video} title={`Technika: ${exercise?.name || 'ćwiczenie'}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>}
      {!video && (exercise?.photo1_url || exercise?.photo2_url) && <div className="onboarding-technique-images">{exercise.photo1_url && <figure><img src={exercise.photo1_url} alt={exercise.name + ' — pozycja początkowa'} loading="lazy"/><figcaption>Pozycja początkowa</figcaption></figure>}{exercise.photo2_url && <figure><img src={exercise.photo2_url} alt={exercise.name + ' — pozycja końcowa'} loading="lazy"/><figcaption>Pozycja końcowa</figcaption></figure>}</div>}
      {!exercise?.technique && !video && !exercise?.photo1_url && !exercise?.photo2_url && <a href="/technika/" className="btn ghost small">Otwórz bibliotekę techniki</a>}
    </details>;
  }

  async function finish(withTest) {
    setError('');
    if (!userId) return;
    if (withTest && (!validateBaseline(pullups, pushups) || !validateBaseline(coreReps, coreReps) || !coreExerciseId)) {
      setError('Wybierz ćwiczenia i wpisz pełne liczby od 0 do 100. Jeśli nie wykonujesz jeszcze ćwiczenia, wpisz 0.');
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const update = withTest ? {
      baseline_pullup_reps: Number(pullups),
      baseline_pushup_reps: Number(pushups),
      baseline_core_exercise_id: coreExerciseId,
      baseline_core_reps: Number(coreReps),
      baseline_tested_at: now,
      progression_pullup_id: pullupVariant,
      progression_pushup_id: pushupVariant,
      onboarding_completed_at: now,
    } : { onboarding_completed_at: now };
    const { error: saveError } = await sb.from('profiles').update(update).eq('id', userId);
    setSaving(false);
    if (saveError) {
      setError('Nie udało się zapisać ustawień. Spróbuj ponownie.');
      return;
    }
    router.replace('/panel/');
  }

  if (loading) return <AuthShell wide><p className="hint">Przygotowuję Twój start…</p></AuthShell>;

  return (
    <AuthShell wide>
      <main className="onboarding">
        
        <h1>Sprawdź swój punkt startowy</h1>
        <p className="hint">Najpierw wybierz ćwiczenie, potem wpisz liczbę poprawnych powtórzeń. Pokażę Ci też wskazówki techniczne i film, jeśli jest dostępny. Możesz pominąć test i ustawić poziom później w zakładce Progresje.</p>
        {error && <div className="msg err" role="alert">{error}</div>}
        <section className="onboarding-test-card">
          <div className="onboarding-number">01</div>
          <div className="onboarding-copy">
            <h2>Podciąganie</h2>
            <p>Wybierz wariant, który potrafisz wykonać. Następnie wpisz liczbę poprawnych powtórzeń.</p>
            <label htmlFor="baseline-pullup-variant">Wybierz ćwiczenie</label>
            <select id="baseline-pullup-variant" value={pullupVariant} onChange={e => setPullupVariant(e.target.value)}>
              {ONBOARDING_PATHS.pullup.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.name}</option>)}
            </select>
            <label htmlFor="baseline-pullups">Liczba powtórzeń</label>
            <input id="baseline-pullups" type="number" min="0" max="100" step="1" inputMode="numeric" value={pullups} onChange={e => setPullups(e.target.value)} />
            <Technique exerciseId={pullupVariant} fallback="Wykonuj ruch kontrolowanie, bez szarpania i tylko w zakresie, który potrafisz utrzymać poprawnie." />
          </div>
        </section>
        <section className="onboarding-test-card">
          <div className="onboarding-number">02</div>
          <div className="onboarding-copy">
            <h2>Pompki</h2>
            <p>Wybierz wariant pompek, który potrafisz wykonać. Następnie wpisz liczbę poprawnych powtórzeń.</p>
            <label htmlFor="baseline-pushup-variant">Wybierz ćwiczenie</label>
            <select id="baseline-pushup-variant" value={pushupVariant} onChange={e => setPushupVariant(e.target.value)}>
              {ONBOARDING_PATHS.pushup.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.name}</option>)}
            </select>
            <label htmlFor="baseline-pushups">Liczba powtórzeń</label>
            <input id="baseline-pushups" type="number" min="0" max="100" step="1" inputMode="numeric" value={pushups} onChange={e => setPushups(e.target.value)} />
            <Technique exerciseId={pushupVariant} fallback="Napnij brzuch, utrzymuj stabilną pozycję ciała i wykonuj każde powtórzenie w kontrolowany sposób." />
          </div>
        </section>
        <section className="onboarding-test-card">
          <div className="onboarding-number">03</div>
          <div className="onboarding-copy">
            <h2>Brzuch</h2>
            <p>Wybierz ćwiczenie na brzuch, które znasz i wpisz liczbę poprawnych powtórzeń lub sekund.</p>
            <label htmlFor="baseline-core-exercise">Wybierz ćwiczenie</label>
            <select id="baseline-core-exercise" value={coreExerciseId} onChange={e => setCoreExerciseId(e.target.value)}>
              {coreExercises.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.name}</option>)}
            </select>
            <label htmlFor="baseline-core-reps">Liczba powtórzeń lub sekund</label>
            <input id="baseline-core-reps" type="number" min="0" max="100" step="1" inputMode="numeric" value={coreReps} onChange={e => setCoreReps(e.target.value)} />
            {coreExerciseId && <Technique exerciseId={coreExerciseId} fallback="Wykonuj ćwiczenie powoli i kontroluj ruch." />}
            {!coreExercises.length && <p className="onboarding-note">Nie znaleźliśmy jeszcze opublikowanych ćwiczeń na brzuch. Możesz pominąć test i ustawić poziom później.</p>}
          </div>
        </section>
        <p className="onboarding-safety">Nie testuj się na siłę. Zapisz tylko powtórzenia wykonane poprawną techniką i przerwij, gdy tracisz kontrolę ruchu lub odczuwasz ból. Później możesz zmienić zapisane wyniki.</p>
        <button className="btn onboarding-submit" type="button" disabled={saving} onClick={() => finish(true)}>{saving ? 'Zapisuję…' : 'Zapisz wyniki i rozpocznij →'}</button>
        <button className="btn ghost onboarding-skip" type="button" disabled={saving} onClick={() => finish(false)}>Pomiń test, wybiorę poziom później</button>
      </main>
    </AuthShell>
  );
}
