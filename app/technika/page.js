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
  const [view, setView] = useState('library');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const checkoutUrl = process.env.NEXT_PUBLIC_ECOMFLY_CHECKOUT_URL || 'https://ecomfly.shop/c/h7ktucjt';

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

  if (locked) return <AuthShell><section className="training-card"><p className="training-eyebrow">TREN!UJ / DOSTĘP</p><h1>Biblioteka ćwiczeń jest zablokowana</h1><p className="hint">Instrukcje i materiały treningowe są dostępne po wykupieniu dostępu. Po zakupie użyj tego samego adresu e-mail, co przy logowaniu, i odśwież stronę.</p><a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp</a><p style={{marginTop:18}}><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;

  return (
    <AuthShell>
      <div className="exercise-library-head">
        <div><p className="training-eyebrow">TREN!UJ / BIBLIOTEKA</p><h1>Ćwiczenia</h1><p className="hint">Wybierz partię mięśniową i znajdź ćwiczenia do swojego treningu.</p></div>
        <Link className="btn ghost small" href="/panel/">Wróć do panelu →</Link>
      </div>
      {error && <div className="msg err">{error}</div>}
      <section className="exercise-library-card">
        <div className="exercise-view-switch" role="tablist" aria-label="Widok biblioteki">
          <button type="button" role="tab" aria-selected={view === 'library'} className={view === 'library' ? 'active' : ''} onClick={() => setView('library')}>Biblioteka ćwiczeń</button>
          <button type="button" role="tab" aria-selected={view === 'progressions'} className={view === 'progressions' ? 'active' : ''} onClick={() => { setGroup('pull'); setView('progressions'); }}>Progresje</button>
        </div>
        {view === 'library' && <>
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
        </>}
        {view === 'progressions' && <section className="pull-progression">
          <div className="pull-progression-heading">
            <span className="training-eyebrow">PROGRAM DLA POCZĄTKUJĄCYCH</span>
            <h2>Od pierwszego zwisu do 5–10 podciągnięć</h2>
            <p>Tren!uj skupia się teraz na solidnych podstawach kalisteniki. Przechodź dalej, gdy kontrolujesz aktualny wariant i mieścisz się w zakresie powtórzeń.</p>
          </div>
          <div className="beginner-goal-card">
            <div>
              <span className="pull-extra-label">CEL OBECNEGO PROGRAMU</span>
              <h3>Zbuduj solidne podstawy</h3>
              <p>Program ma pomóc Ci stopniowo dojść do tych wyników. Tempo zależy od Twojego poziomu, regularności i możliwości — nie obiecujemy konkretnego terminu.</p>
            </div>
            <div className="beginner-goal-stats">
              <div><strong>5–10</strong><span>podciągnięć</span></div>
              <div><strong>10–15</strong><span>pompek</span></div>
            </div>
            <p className="beginner-goal-footnote">To zakresy docelowe etapu początkującego, a nie limit Twoich dalszych możliwości. Kolejne poziomy będą osobnym rozszerzeniem Tren!uj.</p>
          </div>
          <div className="pull-progression-list">
            {[
              ['01','Zwis na drążku','Zbuduj pewny chwyt i naucz się utrzymywać stabilną pozycję.'],
              ['02','Scapular pull-ups','W zwisie wykonuj kontrolowany ruch łopatek bez zginania łokci.'],
              ['03','Podciąganie australijskie','Ćwicz przyciąganie klatki do drążka ustawionego niżej, utrzymując napięte ciało.'],
              ['04','Negatywy podciągania podchwytem','Wejdź do górnej pozycji z pomocą i powoli opuszczaj ciało.'],
              ['05','Negatywy podciągania nachwytem','Powtórz kontrolowane opuszczanie nachwytem.'],
              ['06','Izometryczne utrzymanie na drążku','Utrzymaj pozycję z brodą nad drążkiem. Skup się na stabilności i napięciu, bez kołysania.'],
              ['07','Klasyczne podciąganie','Wykonaj pełny, kontrolowany ruch od zwisu do brody nad drążkiem.']
            ].map(([number, name, description]) => <article className="pull-progression-step" key={number}>
              <span className="pull-progression-number">{number}</span>
              <div><h3>{name}</h3><p>{description}</p></div>
            </article>)}
          </div>
          <div className="pull-progression-extras">
            <div className="pull-extra-card"><span className="pull-extra-label">WARIANT DODATKOWY</span><h3>Podciąganie z gumą oporową</h3><p>Może ułatwić wykonanie pełnego ruchu, jeśli masz gumę. Nie jest obowiązkowym etapem.</p></div>
            <div className="pull-extra-card"><span className="pull-extra-label">WSKAZÓWKA</span><h3>Nie ścigaj się z etapami</h3><p>Najważniejsza jest kontrola ruchu. Jeśli tracisz technikę, wróć do łatwiejszego wariantu.</p></div>
          </div>
          <button className="btn ghost small" type="button" onClick={() => setView('library')}>Zobacz ćwiczenia z biblioteki</button>
        </section>}
      </section>
    </AuthShell>
  );
}
