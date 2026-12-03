'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

const GROUPS = [
  { key: 'push', label: 'Push', subtitle: 'Klatka piersiowa, barki i tricepsy', category: 'Pompki' },
  { key: 'pull', label: 'Pull', subtitle: 'Plecy, bicepsy i ruchy przyciągania', category: 'Podciąganie' },
  { key: 'core', label: 'Core', subtitle: 'Mięśnie brzucha i stabilizacja', category: 'Brzuch' },
  { key: 'legs', label: 'Legs', subtitle: 'Nogi i pośladki', category: 'Nogi' },
];

export default function TechnikaPage() {
  const router = useRouter();
  const sb = useMemo(() => getSupabase(), []);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('push');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || '';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session?.user) return router.replace('/logowanie/');
        const { data: adminRow, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
        if (adminError) throw adminError;
        if (!adminRow) {
          const { error: syncError } = await sb.functions.invoke('ecomfly-access', { body: {} });
          if (syncError) throw new Error('Nie udało się potwierdzić płatności. Odśwież stronę za chwilę.');
          const { data: accessRows, error: accessError } = await sb.from('access_periods').select('starts_at,ends_at').eq('user_id', session.user.id).order('ends_at', { ascending: false }).limit(10);
          if (accessError) throw accessError;
          const now = Date.now();
          const hasAccess = (accessRows || []).some(a => new Date(a.starts_at).getTime() <= now && new Date(a.ends_at).getTime() > now);
          if (!hasAccess) { if (!cancelled) { setLocked(true); setLoading(false); } return; }
        }
        const [{ data: ex, error: ee }, { data: cats, error: ce }] = await Promise.all([
          sb.from('exercises').select('id,name,technique,rest_seconds,reps_min,reps_max,target_unit,photo1_url,photo2_url,video_url,category_id,category:categories(name)').eq('published', true).order('name'),
          sb.from('categories').select('id,name').order('name'),
        ]);
        if (ee) throw ee;
        if (ce) throw ce;
        if (!cancelled) { setItems(ex || []); setCategories(cats || []); }
      } catch (e) {
        if (!cancelled) setError(e.message || 'Nie udało się załadować biblioteki.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [sb, router]);

  const selectedGroup = GROUPS.find(g => g.key === group) || GROUPS[0];
  const selectedCategory = categories.find(c => c.name === selectedGroup.category);
  const filtered = items.filter(x => x.category_id === selectedCategory?.id && x.name.toLowerCase().includes(query.trim().toLowerCase()));
  const counts = Object.fromEntries(GROUPS.map(g => {
    const id = categories.find(c => c.name === g.category)?.id;
    return [g.key, items.filter(x => x.category_id === id).length];
  }));

  if (locked) return <AuthShell><section className="training-card"><p className="training-eyebrow">TREN!UJ / DOSTĘP</p><h1>Biblioteka ćwiczeń jest zablokowana</h1><p className="hint">Instrukcje i materiały treningowe są dostępne po wykupieniu dostępu. Po zakupie użyj tego samego adresu e-mail, co przy logowaniu, i odśwież stronę.</p>{checkoutUrl ? <a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp</a> : <p className="hint">Link do płatności jest chwilowo niedostępny.</p>}<p style={{marginTop:18}}><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;

  return (
    <AuthShell>
      <div className="exercise-library-head">
        <div><p className="training-eyebrow">TREN!UJ / BIBLIOTEKA</p><h1>Ćwiczenia</h1><p className="hint">Wybierz partię mięśniową i znajdź ćwiczenia do swojego treningu.</p></div>
        <Link className="btn ghost small" href="/panel/">Wróć do panelu →</Link>
      </div>
      {error && <div className="msg err">{error}</div>}
      <section className="exercise-library-card">
        <div className="exercise-tabs" role="tablist" aria-label="Kategorie ćwiczeń">
          {GROUPS.map(g => <button key={g.key} type="button" role="tab" aria-selected={group === g.key} className={group === g.key ? 'active' : ''} onClick={() => setGroup(g.key)}><strong>{g.label}</strong><span>{counts[g.key] || 0} ćw.</span></button>)}
        </div>
        <div className="exercise-group-intro">
          <div><span className="training-eyebrow">KATEGORIA</span><h2>{selectedGroup.label}</h2><p>{selectedGroup.subtitle}</p></div>
          <label className="exercise-search"><span>Szukaj ćwiczenia</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Np. pompki, plank…" /></label>
        </div>
        {loading ? <p className="hint">Ładuję ćwiczenia…</p> : filtered.length ? <div className="exercise-grid">
          {filtered.map(x => <article className="exercise-card" key={x.id}>
            <div className="exercise-card-top"><span>{selectedGroup.label}</span></div>
            <h3>{x.name}</h3><p className="exercise-reps">{x.reps_min}–{x.reps_max} {x.target_unit === 'seconds' ? 'sekund' : 'powtórzeń'}</p>
            {x.photo1_url || x.photo2_url ? <div className="training-media">{x.photo1_url && <img src={x.photo1_url} alt={x.name} />}{x.photo2_url && <img src={x.photo2_url} alt={x.name + ' — drugi etap'} />}</div> : null}
            {x.technique ? <p className="exercise-technique">{x.technique}</p> : <p className="exercise-missing">Opis techniki i materiały do tego ćwiczenia są w przygotowaniu.</p>}
            {x.video_url && <a className="exercise-video" href={x.video_url} target="_blank" rel="noreferrer">Obejrzyj film instruktażowy ↗</a>}
          </article>)}
        </div> : <div className="exercise-empty"><strong>Brak ćwiczeń w tej kategorii</strong><p>Ta część biblioteki będzie uzupełniana.</p></div>}
      </section>
    </AuthShell>
  );
}
