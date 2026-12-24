'use client';

import { createPortal } from 'react-dom';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { signExerciseMediaRows } from '../../lib/exercise-media';
import { sortCoreExercises } from '../../lib/core-exercise-order.mjs';

function getYouTubeThumbnailUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let id = null;
    if (host === 'youtu.be') id = parsed.pathname.split('/').filter(Boolean)[0] || null;
    else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      id = parsed.searchParams.get('v') || (['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : null);
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
  } catch { return null; }
}

function getYouTubeEmbedUrl(url) {
  try {
    const parsed = new URL(url);
    const id = parsed.hostname.includes('youtu.be') ? parsed.pathname.slice(1) : parsed.pathname.includes('/shorts/') ? parsed.pathname.split('/shorts/')[1]?.split('/')[0] : parsed.searchParams.get('v');
    return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : null;
  } catch { return null; }
}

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
  const [openExerciseId, setOpenExerciseId] = useState(null);
  const exerciseRefs = useRef({});
  const [activeVideo, setActiveVideo] = useState(null);
  const [videoPortalReady, setVideoPortalReady] = useState(false);
  useEffect(() => { setVideoPortalReady(true); }, []);
  useEffect(() => {
    if (!openExerciseId) return;
    const exercise = exerciseRefs.current[openExerciseId];
    if (!exercise) return;
    // Scroll the whole accordion card, not only its image. This keeps the
    // exercise title visible and places the expanded content below it.
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        exercise.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start',
          inline: 'nearest',
        });
      });
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [openExerciseId]);
  useEffect(() => {
    if (!activeVideo || !videoPortalReady) return;
    const previousOverflow = document.body.style.overflow;
    const previousTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.touchAction = previousTouchAction;
    };
  }, [activeVideo, videoPortalReady]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('push');
  const [view, setView] = useState('library');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [pathCategory, setPathCategory] = useState('podciaganie');
  const [currentProgressions, setCurrentProgressions] = useState({ progression_pullup_id: 'dc635b2c-3def-4728-bdc4-42061d5c6544', progression_pushup_id: '69d2ad9d-5e24-40ba-907b-7f62111c4241' });
  const [savingProgression, setSavingProgression] = useState('');
  const [progressionMessage, setProgressionMessage] = useState('');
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
        const [{ data: ex, error: ee }, { data: cats, error: ce }, { data: profile, error: pe }] = await Promise.all([
          sb.from('exercises').select('id,name,technique,rest_seconds,reps_min,reps_max,target_unit,photo1_url,photo2_url,video_url,category_id,category:categories(name)').eq('published', true).order('name'),
          sb.from('categories').select('id,name').order('name'),
          sb.from('profiles').select('progression_pullup_id,progression_pushup_id').eq('id', session.user.id).maybeSingle(),
        ]);
        if (ee) throw ee;
        if (ce) throw ce;
        if (pe) throw pe;
        if (!cancelled) {
          setItems(await signExerciseMediaRows(sb, ex || [])); setCategories(cats || []);
          setCurrentProgressions(current => ({
            progression_pullup_id: profile?.progression_pullup_id || current.progression_pullup_id,
            progression_pushup_id: profile?.progression_pushup_id || current.progression_pushup_id,
          }));
        }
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
  const filteredItems = items.filter(x => x.category_id === selectedCategory?.id && x.name.toLowerCase().includes(query.trim().toLowerCase()));
  const filtered = group === 'core' ? sortCoreExercises(filteredItems) : filteredItems;
  const counts = Object.fromEntries(GROUPS.map(g => {
    const id = categories.find(c => c.name === g.category)?.id;
    return [g.key, items.filter(x => x.category_id === id).length];
  }));

  if (locked) return <AuthShell wide><section className="training-card"><h1>Biblioteka ćwiczeń jest zablokowana</h1><p className="hint">Udostępniam instrukcje i materiały treningowe po wykupieniu dostępu. Po zakupie zaloguj się na ten sam adres e-mail, którego użyłeś podczas zakupu, i odśwież stronę.</p><a className="btn" href={checkoutUrl} target="_blank" rel="noreferrer">Kup dostęp</a><p style={{marginTop:18}}><Link href="/panel/">Wróć do panelu</Link></p></section></AuthShell>;

  return (
    <AuthShell wide>
      <div className="exercise-library-head">
        <div><h1>Ćwiczenia</h1><p className="hint">Wybierz partię mięśniową, a pokażę Ci ćwiczenia, które możesz wykorzystać w treningu.</p></div>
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
          <div><h2>{selectedGroup.label}</h2><p>{selectedGroup.subtitle}</p></div>
          <label className="exercise-search"><span>Szukaj ćwiczenia</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Np. pompki, plank…" /></label>
        </div>
        {loading ? <p className="hint">Ładuję ćwiczenia…</p> : filtered.length ? <div className="exercise-grid">
          {filtered.map((x, index) => <details className="exercise-card exercise-accordion" key={x.id} ref={node => { if (node) exerciseRefs.current[x.id] = node; else delete exerciseRefs.current[x.id]; }} open={openExerciseId === x.id}>
            <summary className="exercise-list-summary" onClick={event => { event.preventDefault(); setOpenExerciseId(current => current === x.id ? null : x.id); }}>
              <div>
                <h3>{group === 'core' ? `${index + 1}. ` : ''}{x.name}</h3>
                <p className="exercise-reps">{x.reps_min}–{x.reps_max} {x.target_unit === 'seconds' ? 'sekund' : 'powtórzeń'}</p>
              </div>
              <span className="exercise-expand-icon" aria-hidden="true"><svg viewBox="0 0 20 20" focusable="false"><path d="m5 7.5 5 5 5-5" /></svg></span>
            </summary>
            <div className="exercise-details-content">
              {x.photo1_url || x.photo2_url ? <div className="training-media">{x.photo1_url && <img src={x.photo1_url} alt={x.name} loading="lazy" />}{x.photo2_url && <img src={x.photo2_url} alt={x.name + ' — drugi etap'} loading="lazy" />}</div> : null}
              {x.technique ? <p className="exercise-technique">{x.technique}</p> : <p className="exercise-missing">Opis techniki i materiały do tego ćwiczenia są w przygotowaniu.</p>}
              {x.video_url && <button type="button" className="exercise-video" onClick={() => { const src = getYouTubeEmbedUrl(x.video_url); if (src) setActiveVideo({ title: x.name, src }); }}>▶ Obejrzyj film instruktażowy</button>}
            </div>
          </details>)}
        </div> : <div className="exercise-empty"><strong>Brak ćwiczeń w tej kategorii</strong><p>Ta część biblioteki będzie uzupełniana.</p></div>}
        </>}
        {view === 'progressions' && <section className="pull-progression">
          <div className="pull-progression-heading">
            
            <h2>Buduj siłę krok po kroku</h2>
            <p>Wybierz ścieżkę i ustaw wariant, nad którym teraz pracujesz. Zapamiętam Twój wybór i wykorzystam go w kolejnych treningach.</p>
          </div>
          <div className="beginner-goal-card">
            <div><span className="pull-extra-label">CEL OBECNEGO PROGRAMU</span><h3>Zbuduj solidne podstawy</h3><p>To cele etapu początkującego, a nie gwarantowany wynik ani termin. Kolejne poziomy będą osobnym rozszerzeniem Tren!uj.</p></div>
            <div className="beginner-goal-stats"><div><strong>5+</strong><span>podciągnięć</span></div><div><strong>10+</strong><span>pompek</span></div></div>
          </div>
          <div className="progression-path-switch" role="tablist" aria-label="Wybierz ścieżkę progresji">
            <button type="button" role="tab" aria-selected={pathCategory === 'podciaganie'} className={pathCategory === 'podciaganie' ? 'active' : ''} onClick={() => { setPathCategory('podciaganie'); setProgressionMessage(''); }}>Podciąganie</button>
            <button type="button" role="tab" aria-selected={pathCategory === 'pompki'} className={pathCategory === 'pompki' ? 'active' : ''} onClick={() => { setPathCategory('pompki'); setProgressionMessage(''); }}>Pompki</button>
          </div>
          {(() => {
            const paths = {
              podciaganie: {
                title: 'Droga do pierwszego podciągnięcia',
                intro: 'Pracuj nad chwytem, kontrolą łopatek i siłą przyciągania. Gdy opanujesz dany wariant, przejdź do kolejnego.',
                profileField: 'progression_pullup_id',
                ids: ['dc635b2c-3def-4728-bdc4-42061d5c6544','8df7f261-d5ad-44f8-ab70-39bb4675b59d','da80ce1a-c212-4e85-ace5-5b5c85cb1d75','cbd9a559-dc87-4acc-aec0-fb04b8839043','f561c802-aaa7-40e4-b2db-4099b23a8298','3405570e-2471-417b-8889-10b3b57ed22b','9437fa1f-11b0-4253-893e-adbe6024b032'],
                notes: ['Buduj pewny chwyt. Utrzymuj aktywne barki i kontroluj pozycję.','Wykonuj ruch łopatkami bez zginania łokci.','Przyciągaj klatkę do drążka, utrzymując napięte ciało.','Opuszczaj się powoli z górnej pozycji, używając podchwytu.','Kontroluj fazę opuszczania nachwytem.','Wykonuj pełny ruch podchwytem bez bujania i z kontrolą.','Wykonuj pełny ruch nachwytem bez bujania i z kontrolą.'],
              },
              pompki: {
                title: 'Droga do 10–15 pompek',
                intro: 'Zacznij od wariantu, w którym możesz utrzymać stabilną sylwetkę i pełny, kontrolowany zakres ruchu.',
                profileField: 'progression_pushup_id',
                ids: ['4dea66a6-70dc-4119-8ccc-e2a191149010','f904c3e8-33d2-4604-ba9f-b1b5d71db9f0','12f63cfa-e18b-40fe-b35e-d5e98de219dc','5d68787b-b6a9-48c2-843a-c4212cc14713','69d2ad9d-5e24-40ba-907b-7f62111c4241','ad732a92-eec2-4bc5-8694-0d3f64a46597','770e593c-5f6b-4877-83ab-4193e9ece9bc','ce00e7c3-f849-4edc-a408-a8ba61cb99af'],
                notes: ['Zacznij od ściany, pilnując napięcia brzucha i stabilnych barków.','Utrzymaj prostą linię ciała od głowy do pięt, napnij brzuch i pośladki. Zacznij od stabilnego podporu na wyprostowanych rękach.','Wykonuj ruch łopatkami bez uginania łokci, zachowując stabilny tułów.','Stopniowo obniżaj podwyższenie pod rękami.','Wykonuj pompki na kolanach w pełnym, kontrolowanym zakresie.','Kontroluj powolne opuszczanie ciała.','Pracuj nad coraz większym zakresem pompki.','Pracuj nad pełnymi pompkami z zachowaniem techniki.'],
              },
            };
            const path = paths[pathCategory];
            const selectedId = currentProgressions[path.profileField];
            const available = path.ids.map((id, index) => ({ exercise: items.find(item => item.id === id), index })).filter(item => item.exercise);
            async function chooseProgression(exerciseId) {
              setSavingProgression(path.profileField);
              setProgressionMessage('');
              const { data: { session } } = await sb.auth.getSession();
              if (!session?.user) { setSavingProgression(''); setProgressionMessage('Sesja wygasła. Zaloguj się ponownie.'); return; }
              const { error: saveError } = await sb.from('profiles').update({ [path.profileField]: exerciseId }).eq('id', session.user.id);
              setSavingProgression('');
              if (saveError) { setProgressionMessage('Nie udało się zapisać wariantu. Spróbuj ponownie.'); return; }
              setCurrentProgressions(current => ({ ...current, [path.profileField]: exerciseId }));
              setProgressionMessage('Zapisano. Ten wariant będzie używany w kolejnych treningach.');
            }
            return <div className="progression-path-content">
              <div className="progression-path-title"><div><h3>{path.title}</h3><p>{path.intro}</p></div><span className="progression-count">{available.length} etapów</span></div>
              <div className="progression-stage-list">
                {available.map(({ exercise, index }) => {
                  const active = selectedId === exercise.id;
                  const isDone = selectedId && path.ids.indexOf(selectedId) > index;
                  return <article className={'progression-stage' + (active ? ' is-current' : '') + (isDone ? ' is-before' : '')} key={exercise.id}>
                    <div className="progression-stage-number">{isDone ? '✓' : String(index + 1).padStart(2, '0')}</div>
                    <div className="progression-stage-main">
                      <div className="progression-stage-heading"><h4>{exercise.name}</h4>{active && <span className="progression-current-label">TWÓJ WARIANT</span>}</div>
                      <p>{path.notes[index]}</p>
                      <div className="progression-stage-meta">{exercise.target_unit === 'seconds' ? 'Czas: ' : 'Zakres: '}{exercise.reps_min}–{exercise.reps_max} {exercise.target_unit === 'seconds' ? 'sek.' : 'powt.'}</div>
                      {exercise.technique && <details className="progression-technique"><summary>Wskazówki techniczne</summary><p>{exercise.technique}</p></details>}
                      {!active && <button type="button" className="btn ghost small progression-select" disabled={!!savingProgression} onClick={() => chooseProgression(exercise.id)}>{savingProgression === path.profileField ? 'Zapisuję…' : 'Ustaw jako aktualny wariant'}</button>}
                    </div>
                  </article>;
                })}
              </div>
              {!available.length && <div className="exercise-empty"><strong>Nie znalazłem ćwiczeń w tej ścieżce</strong><p>Sprawdź, czy opublikowałem ćwiczenia w bibliotece.</p></div>}
              <div className="progression-guidance"><strong>Kiedy przejść dalej?</strong><p>Przejdź do trudniejszego wariantu, gdy wykonujesz obecne ćwiczenie w górnym zakresie powtórzeń lub czasu, we wszystkich seriach i bez utraty techniki. Jeśli ruch staje się niekontrolowany, zostań przy obecnym etapie.</p></div>
              {progressionMessage && <p className={progressionMessage.startsWith('Zapisano') ? 'msg ok' : 'msg err'} role="status">{progressionMessage}</p>}
            </div>;
          })()}
          <button className="btn ghost small" type="button" onClick={() => { setView('library'); setGroup(pathCategory === 'pompki' ? 'push' : 'pull'); }}>Zobacz ćwiczenia z biblioteki</button>
        </section>}
      </section>

      {activeVideo && videoPortalReady && createPortal(
        <div className="exercise-video-overlay" role="dialog" aria-modal="true" aria-label="Film instruktażowy" onClick={() => setActiveVideo(null)}>
          <div className="exercise-video-viewer" onClick={event => event.stopPropagation()}>
            <div className="exercise-video-topbar">
              <strong>{activeVideo.title}</strong>
              <button type="button" onClick={() => setActiveVideo(null)} aria-label="Zamknij film">×</button>
            </div>
            <div className="exercise-video-frame">
              <iframe src={activeVideo.src} title={activeVideo.title} loading="eager" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
            </div>
          </div>
        </div>,
        document.body
      )}
    </AuthShell>
  );
}
