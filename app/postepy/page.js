'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { getGoalPageRange, hasNextPage } from '../../lib/tracking-pagination.mjs';

export default function PostepyPage() {
  const router = useRouter();
  const sb = useMemo(() => getSupabase(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [goals, setGoals] = useState([]);
  const [goalsHasMore, setGoalsHasMore] = useState(false);
  const [loadingMoreGoals, setLoadingMoreGoals] = useState(false);
  const GOALS_PAGE_SIZE = 20;
  const [exercises, setExercises] = useState([]);
  const [exerciseId, setExerciseId] = useState('');
  const [target, setTarget] = useState(15);
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

  async function load() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) return router.replace('/logowanie/');
    const { data: adminRow, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (adminError) throw adminError;
    if (!adminRow) {
      const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
      if (syncError) throw new Error('Nie udało się potwierdzić płatności. Odśwież stronę za chwilę.');
      const { data: accessRows, error: accessError } = await sb.from('access_periods').select('starts_at, ends_at').eq('user_id', session.user.id).order('ends_at', { ascending: false }).limit(10);
      if (accessError) throw accessError;
      const now = Date.now();
      const hasAccess = (accessRows || []).some(a => new Date(a.starts_at).getTime() <= now && new Date(a.ends_at).getTime() > now);
      if (!hasAccess) { setLocked(true); setLoading(false); return; }
    }
    const [{ data: goalRows, error: goalError }, { data: exerciseRows, error: exerciseError }] = await Promise.all([
      sb.from('goals').select('id, target_reps, achieved_at, created_at, due_date, exercise:exercises(id,name)').eq('user_id', session.user.id).order('created_at', { ascending: false }).range(0, GOALS_PAGE_SIZE - 1),
      sb.from('exercises').select('id,name').eq('published', true).order('name')
    ]);
    if (goalError || exerciseError) throw goalError || exerciseError;
    setGoals(goalRows || []);
    setGoalsHasMore(hasNextPage(goalRows || [], GOALS_PAGE_SIZE));
    setExercises(exerciseRows || []);
    if (!exerciseId && exerciseRows?.length) setExerciseId(exerciseRows[0].id);
    setLoading(false);
  }

  useEffect(() => { load().catch(e => { setError(e.message || 'Nie udało się pobrać celów.'); setLoading(false); }); }, []);

  async function loadMoreGoals() {
    if (loadingMoreGoals || !goalsHasMore) return;
    setLoadingMoreGoals(true);
    setError('');
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.user) return router.replace('/logowanie/');
      const { from, to } = getGoalPageRange(goals.length, GOALS_PAGE_SIZE);
      const { data, error: queryError } = await sb.from('goals')
        .select('id, target_reps, achieved_at, created_at, due_date, exercise:exercises(id,name)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .range(from, to);
      if (queryError) throw queryError;
      setGoals(current => [...current, ...(data || [])]);
      setGoalsHasMore(hasNextPage(data || [], GOALS_PAGE_SIZE));
    } catch (e) {
      setError(e.message || 'Nie udało się pobrać starszych celów.');
    } finally {
      setLoadingMoreGoals(false);
    }
  }

  async function addGoal(e) {
    e.preventDefault(); setSaving(true); setError('');
    const { data: { session } } = await sb.auth.getSession();
    const { error: insertError } = await sb.from('goals').insert({ user_id: session.user.id, exercise_id: exerciseId, target_reps: Number(target), due_date: dueDate || null });
    if (insertError) setError(insertError.message); else await load();
    setSaving(false);
  }

  async function completeGoal(id) {
    const { error: updateError } = await sb.from('goals').update({ achieved_at: new Date().toISOString() }).eq('id', id);
    if (updateError) setError(updateError.message); else await load();
  }

  async function removeGoal(id) {
    const { error: deleteError } = await sb.from('goals').delete().eq('id', id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  if (locked) return <AuthShell><section className="training-card"><p className="training-eyebrow">TREN!UJ / DOSTĘP</p><h1>Postępy i cele są zablokowane</h1><p className="hint">Zapisywanie celów i śledzenie postępów jest dostępne po wykupieniu dostępu. Po zakupie użyj tego samego adresu e-mail, co przy logowaniu, i odśwież stronę.</p>{checkoutUrl ? <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp — 89 zł / 365 dni</a> : <p className="hint">Link do płatności jest chwilowo niedostępny.</p>}<p><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;
  return <AuthShell>
    <main className="progress-page">
    <header className="progress-page-head">
      <div><p className="training-eyebrow">TREN!UJ / POSTĘPY</p><h1>Twoje cele</h1><p className="hint">Ustal własny cel i oznacz go, gdy go osiągniesz. Bez narzuconych terminów.</p></div>
      <Link className="btn ghost small" href="/panel/">Wróć do panelu →</Link>
    </header>
    
    {error && <div className="msg err" role="alert">{error}</div>}
    {loading ? <p className="hint">Ładuję cele…</p> : <>
      <section className="training-card">
        <h2>Dodaj cel</h2>
        {exercises.length ? <form className="admin-form" onSubmit={addGoal}>
          <label>Ćwiczenie<select value={exerciseId} onChange={e=>setExerciseId(e.target.value)}>{exercises.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label>Docelowa liczba powtórzeń<input type="number" min="1" max="1000" value={target} onChange={e=>setTarget(e.target.value)} required /></label>
          <label>Termin celu (opcjonalnie)<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} /></label>
          <button className="btn" disabled={saving || !exerciseId}>{saving ? 'Zapisuję…' : 'Dodaj cel'}</button>
        </form> : <p className="hint">Biblioteka ćwiczeń nie zawiera jeszcze opublikowanych pozycji.</p>}
      </section>
      <section className="training-card">
        <h2>Twoje cele ({goals.length})</h2>
        {goals.length ? goals.map(g=><div className="admin-list-row" key={g.id}>
          <div><strong>{g.exercise?.name || 'Ćwiczenie'}</strong><div className="hint">{g.target_reps} powtórzeń · {g.achieved_at ? 'Osiągnięty' : 'W trakcie'}{g.due_date ? ` · Termin: ${new Date(g.due_date+'T12:00:00').toLocaleDateString('pl-PL')}` : ''}</div></div>
          <div>{!g.achieved_at && <button className="btn small" onClick={()=>completeGoal(g.id)}>Osiągnięty</button>} <button className="btn ghost small" onClick={()=>removeGoal(g.id)}>Usuń</button></div>
        </div>) : <p className="hint">Nie masz jeszcze celów. Dodaj pierwszy powyżej.</p>}
        {goalsHasMore && <button className="btn ghost" onClick={loadMoreGoals} disabled={loadingMoreGoals}>{loadingMoreGoals ? 'Ładuję…' : 'Pokaż starsze cele'}</button>}
      </section>
    </>}
    </main>
  </AuthShell>;
}
