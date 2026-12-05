'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { ONBOARDING_PATHS, recommendStartingVariants, validateBaseline } from '../../lib/training-onboarding.mjs';

export default function StartTreninguPage() {
  const router = useRouter();
  const sb = useMemo(() => getSupabase(), []);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pullups, setPullups] = useState('');
  const [pushups, setPushups] = useState('');
  const [pullupVariant, setPullupVariant] = useState(ONBOARDING_PATHS.pullup[5].id);
  const [pushupVariant, setPushupVariant] = useState(ONBOARDING_PATHS.pushup[3].id);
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
        if (cancelled) return;
        setUserId(user.id);
        setPullupVariant(profile.progression_pullup_id || ONBOARDING_PATHS.pullup[5].id);
        setPushupVariant(profile.progression_pushup_id || ONBOARDING_PATHS.pushup[3].id);
      } catch (e) {
        if (!cancelled) setError(e.message || 'Nie udało się przygotować testu początkowego.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [router, sb]);

  function updateRecommendations(nextPullups, nextPushups) {
    const recommended = recommendStartingVariants(nextPullups, nextPushups);
    setPullupVariant(recommended.progression_pullup_id);
    setPushupVariant(recommended.progression_pushup_id);
  }

  async function finish(withTest) {
    setError('');
    if (!userId) return;
    if (withTest && !validateBaseline(pullups, pushups)) {
      setError('Wpisz pełne liczby od 0 do 100. Jeśli nie wykonujesz jeszcze ćwiczenia, wpisz 0.');
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const update = withTest ? {
      baseline_pullup_reps: Number(pullups),
      baseline_pushup_reps: Number(pushups),
      baseline_tested_at: now,
      progression_pullup_id: pullupVariant,
      progression_pushup_id: pushupVariant,
      onboarding_completed_at: now,
    } : { onboarding_completed_at: now };
    const { error: saveError } = await sb.from('profiles').update(update).eq('id', userId);
    setSaving(false);
    if (saveError) {
      setError('Nie udało się zapisać ustawień. Twoje wyniki nie zostały utracone — spróbuj ponownie.');
      return;
    }
    router.replace('/panel/');
  }

  if (loading) return <AuthShell wide><p className="hint">Przygotowuję Twój start…</p></AuthShell>;

  return (
    <AuthShell wide>
      <main className="onboarding">
        <span className="training-eyebrow">TREN!UJ / TWÓJ START</span>
        <h1>Sprawdź swój punkt startowy</h1>
        <p className="hint">Na podstawie dwóch krótkich wyników dobiorę Ci warianty ćwiczeń. Możesz też pominąć test i ustawić poziom później w zakładce Progresje.</p>
        {error && <div className="msg err" role="alert">{error}</div>}
        <section className="onboarding-test-card">
          <div className="onboarding-number">01</div>
          <div className="onboarding-copy">
            <h2>Podciąganie</h2>
            <p>Wpisz liczbę poprawnych klasycznych podciągnięć wykonanych bez pomocy gumy. Jeśli jeszcze nie wykonujesz żadnego, wpisz 0.</p>
            <label htmlFor="baseline-pullups">Twoja liczba powtórzeń</label>
            <input id="baseline-pullups" type="number" min="0" max="100" step="1" inputMode="numeric" value={pullups} onChange={e => { setPullups(e.target.value); updateRecommendations(e.target.value, pushups); }} />
            <label htmlFor="baseline-pullup-variant">Proponowany przeze mnie wariant — możesz go zmienić</label>
            <select id="baseline-pullup-variant" value={pullupVariant} onChange={e => setPullupVariant(e.target.value)}>
              {ONBOARDING_PATHS.pullup.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.name}</option>)}
            </select>
          </div>
        </section>
        <section className="onboarding-test-card">
          <div className="onboarding-number">02</div>
          <div className="onboarding-copy">
            <h2>Pompki</h2>
            <p>Wpisz liczbę poprawnych klasycznych pompek. Jeśli jeszcze nie wykonujesz żadnej, wpisz 0.</p>
            <label htmlFor="baseline-pushups">Twoja liczba powtórzeń</label>
            <input id="baseline-pushups" type="number" min="0" max="100" step="1" inputMode="numeric" value={pushups} onChange={e => { setPushups(e.target.value); updateRecommendations(pullups, e.target.value); }} />
            <label htmlFor="baseline-pushup-variant">Proponowany przeze mnie wariant — możesz go zmienić</label>
            <select id="baseline-pushup-variant" value={pushupVariant} onChange={e => setPushupVariant(e.target.value)}>
              {ONBOARDING_PATHS.pushup.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.name}</option>)}
            </select>
          </div>
        </section>
        <p className="onboarding-safety">Nie testuj się na siłę. Zapisz tylko powtórzenia wykonane poprawną techniką i przerwij, gdy tracisz kontrolę ruchu lub odczuwasz ból. Później możesz zmienić zapisane wyniki.</p>
        <button className="btn onboarding-submit" type="button" disabled={saving} onClick={() => finish(true)}>{saving ? 'Zapisuję…' : 'Zapisz wyniki i rozpocznij →'}</button>
        <button className="btn ghost onboarding-skip" type="button" disabled={saving} onClick={() => finish(false)}>Pomiń test — wybiorę poziom później</button>
      </main>
    </AuthShell>
  );
}
