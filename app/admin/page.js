'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { getCropSourceRect, getCropPreviewStyle } from '../../lib/image-crop.mjs';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';
import { effectiveAccessRows } from '../../lib/access-control.mjs';
import { getExerciseMediaStoragePath, signExerciseMediaRows } from '../../lib/exercise-media';
import { sortCoreExercises, getCoreExerciseNumber } from '../../lib/core-exercise-order.mjs';

const blankExercise = { name: '', category_id: '', technique: '', rest_seconds: 60, reps_min: 8, reps_max: 12, photo1_url: '', photo2_url: '', video_url: '' };

export default function AdminPage() {
  const router = useRouter();
  const sb = useMemo(() => getSupabase(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState('plans');
  const [plans, setPlans] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [mediaDrafts, setMediaDrafts] = useState({});
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('');
  const [planName, setPlanName] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [unitName, setUnitName] = useState('');
  const [exercise, setExercise] = useState(blankExercise);
  const [assignExercise, setAssignExercise] = useState('');
  const [assignSets, setAssignSets] = useState(3);
  const [categoryName, setCategoryName] = useState('');
  const [linkBase, setLinkBase] = useState('');
  const [linkRelated, setLinkRelated] = useState('');
  const [linkKind, setLinkKind] = useState('alternative');
  const [article, setArticle] = useState({ kind: 'recovery', title: '', body: '' });
  const [users, setUsers] = useState([]);
  const [usersError, setUsersError] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);
  const [userAccountFilter, setUserAccountFilter] = useState('active');
  const [selectedUser, setSelectedUser] = useState('');
  const [userActionConfirm, setUserActionConfirm] = useState(null);
  const [accessEditor, setAccessEditor] = useState(null);
  const [accessEditMode, setAccessEditMode] = useState('date');
  const [accessEditDate, setAccessEditDate] = useState('');
  const [accessEditDays, setAccessEditDays] = useState('30');
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState('');
  const [cropEditor, setCropEditor] = useState(null);
  const [savingCrop, setSavingCrop] = useState(false);
  const cropDragRef = useRef(null);
  const cropPointersRef = useRef(new Map());
  const cropPinchRef = useRef(null);

  async function load() {
    setError('');
    const [{ data: p, error: pe }, { data: ex, error: ee }, { data: cat, error: ce }, { data: drafts, error: de }] = await Promise.all([
      sb.from('plans').select('*').order('sort_order'),
      sb.from('exercises').select('*').order('name'),
      sb.from('categories').select('*').order('name'),
      sb.from('exercise_media_drafts').select('*'),
    ]);
    if (pe || ee || ce || de) throw pe || ee || ce || de;
    const [signedExercises, signedDrafts] = await Promise.all([
      signExerciseMediaRows(sb, ex || []),
      signExerciseMediaRows(sb, drafts || []),
    ]);
    setPlans(p || []);
    setExercises(signedExercises);
    setCategories(cat || []);
    setMediaDrafts(Object.fromEntries(signedDrafts.map(d => [d.exercise_id, { photo1_url: d.photo1_url || '', photo2_url: d.photo2_url || '' }])));
    if (!selectedPlan && p?.length) setSelectedPlan(p[0].id);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session?.user) return router.replace('/logowanie/');
        const { data: admin, error: adminError } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
        if (adminError) throw adminError;
        if (!admin) return router.replace('/panel/');
        await load();
        if (!cancelled) setLoading(false);
      } catch (e) {
        if (!cancelled) { setError(e.message || 'Nie udało się otworzyć panelu administratora.'); setLoading(false); }
      }
    })();
    return () => { cancelled = true; };
  }, [sb, router]);

  useEffect(() => {
    if (!selectedPlan) { setUnits([]); setSelectedUnit(''); return; }
    let cancelled = false;
    sb.from('plan_workouts').select('*').eq('plan_id', selectedPlan).order('position').then(({ data, error: e }) => {
      if (cancelled) return;
      if (e) setError(e.message);
      else { setUnits(data || []); setSelectedUnit(data?.[0]?.id || ''); }
    });
    return () => { cancelled = true; };
  }, [sb, selectedPlan]);

  useEffect(() => {
    if (tab !== 'users') return;
    let cancelled = false;
    setUsersLoading(true);
    setUsersError('');
    sb.functions.invoke('admin-management', { body: { action: 'list_users' } })
      .then(({ data, error: invokeError }) => {
        if (cancelled) return;
        if (invokeError) {
          const status = invokeError.context?.status;
          setUsersError(status === 401
            ? 'Dla bezpieczeństwa potwierdź ponownie logowanie administratora. Pozostałe części panelu działają normalnie.'
            : (invokeError.message || 'Nie udało się pobrać użytkowników.'));
          return;
        }
        setUsers(data?.users || []);
        setSelectedUser(data?.users?.[0]?.id || '');
      })
      .catch(e => { if (!cancelled) setUsersError(e.message || 'Nie udało się pobrać użytkowników.'); })
      .finally(() => { if (!cancelled) setUsersLoading(false); });
    return () => { cancelled = true; };
  }, [sb, tab]);

  function slugify(value) {
    return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cwiczenie';
  }

  async function runSave(fn, success) {
    setSaving(true); setError(''); setMessage('');
    try { await fn(); await load(); setMessage(success); }
    catch (e) { setError(e.message || 'Nie udało się zapisać zmian.'); }
    finally { setSaving(false); }
  }

  async function addPlan(e) {
    e.preventDefault();
    await runSave(async () => {
      const { error: e } = await sb.from('plans').insert({ name: planName.trim(), description: planDescription.trim(), published: false, sort_order: plans.length });
      if (e) throw e;
      setPlanName(''); setPlanDescription('');
    }, 'Dodano plan treningowy.');
  }

  async function togglePlan(plan) {
    await runSave(async () => {
      const { error: e } = await sb.from('plans').update({ published: !plan.published }).eq('id', plan.id);
      if (e) throw e;
    }, 'Zmieniono status publikacji planu.');
  }

  async function addUnit(e) {
    e.preventDefault();
    if (!selectedPlan) return;
    await runSave(async () => {
      const { error: e } = await sb.from('plan_workouts').insert({ plan_id: selectedPlan, name: unitName.trim(), position: units.length, approx_minutes: 45 });
      if (e) throw e;
      setUnitName('');
    }, 'Dodano jednostkę treningową.');
  }

  async function addExercise(e) {
    e.preventDefault();
    await runSave(async () => {
      const payload = { ...exercise, name: exercise.name.trim(), slug: slugify(exercise.name), rest_seconds: Number(exercise.rest_seconds), reps_min: Number(exercise.reps_min), reps_max: Number(exercise.reps_max), category_id: exercise.category_id || null, published: false };
      const { error: e } = await sb.from('exercises').insert(payload);
      if (e) throw e;
      setExercise(blankExercise);
    }, 'Dodano ćwiczenie. Jest nieopublikowane do czasu sprawdzenia.');
  }

  async function addCategory(e) {
    e.preventDefault();
    await runSave(async () => {
      const { error: e } = await sb.from('categories').insert({ name: categoryName.trim(), slug: slugify(categoryName) });
      if (e) throw e;
      setCategoryName('');
    }, 'Dodano kategorię.');
  }

  async function addExerciseLink(e) {
    e.preventDefault();
    await runSave(async () => {
      const { error: e } = await sb.from('exercise_links').insert({ exercise_id: linkBase, related_exercise_id: linkRelated, kind: linkKind });
      if (e) throw e;
    }, 'Dodano relację między ćwiczeniami.');
  }

  function updateMediaDraft(exerciseId, field, value) {
    setMediaDrafts(current => ({ ...current, [exerciseId]: { photo1_url: '', photo2_url: '', ...(current[exerciseId] || {}), [field]: value } }));
  }

  async function saveMediaDraft(item) {
    const draft = mediaDrafts[item.id] || { photo1_url: '', photo2_url: '' };
    await runSave(async () => {
      const { data: { user } } = await sb.auth.getUser();
      const { error: e } = await sb.from('exercise_media_drafts').upsert({ exercise_id: item.id, photo1_url: getExerciseMediaStoragePath(draft.photo1_url) || '', photo2_url: getExerciseMediaStoragePath(draft.photo2_url) || '', updated_at: new Date().toISOString(), updated_by: user?.id || null }, { onConflict: 'exercise_id' });
      if (e) throw e;
    }, 'Zapisano materiały robocze. Nie są jeszcze widoczne w bibliotece.');
  }


  async function publishMedia(item) {
    const draft = mediaDrafts[item.id] || { photo1_url: '', photo2_url: '' };
    const photo1 = getExerciseMediaStoragePath(draft.photo1_url);
    const photo2 = getExerciseMediaStoragePath(draft.photo2_url);
    if (!photo1 || !photo2) {
      setError('Dodaj oba obrazki przed publikacją.');
      return;
    }
    await runSave(async () => {
      const { data, error: e } = await sb.from('exercises')
        .update({ photo1_url: photo1, photo2_url: photo2 })
        .eq('id', item.id)
        .select('id')
        .single();
      if (e) throw e;
      if (!data?.id) throw new Error('Nie udało się potwierdzić publikacji grafik.');
    }, 'Opublikowano grafiki ćwiczenia: ' + item.name + '. Są już dostępne w bibliotece.');
  }

  async function uploadMediaFile(item, field, file) {
    if (!file) return;
    if (!['image/webp', 'image/png', 'image/jpeg'].includes(file.type)) {
      setError('Wybierz plik WebP, PNG lub JPG.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Obrazek może mieć maksymalnie 5 MB.');
      return;
    }
    setError(''); setMessage('');
    setUploadingMedia(item.id + ':' + field);
    try {
      const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : 'jpg';
      const path = item.id + '/' + field + '-' + Date.now() + '.' + ext;
      const { error: uploadError } = await sb.storage.from('exercise-media').upload(path, file, { upsert: true, contentType: file.type, cacheControl: '31536000' });
      if (uploadError) throw uploadError;
      const { data: signedData, error: signedError } = await sb.storage.from('exercise-media').createSignedUrl(path, 3600);
      if (signedError) throw signedError;
      const current = mediaDrafts[item.id] || { photo1_url: '', photo2_url: '' };
      const next = { ...current, [field]: signedData.signedUrl };
      const { data: { user } } = await sb.auth.getUser();
      const { error: saveError } = await sb.from('exercise_media_drafts').upsert({
        exercise_id: item.id,
        photo1_url: getExerciseMediaStoragePath(next.photo1_url) || '',
        photo2_url: getExerciseMediaStoragePath(next.photo2_url) || '',
        updated_at: new Date().toISOString(),
        updated_by: user?.id || null
      }, { onConflict: 'exercise_id' });
      if (saveError) throw saveError;
      setMediaDrafts(currentDrafts => ({ ...currentDrafts, [item.id]: next }));
      setMessage('Przesłano obrazek i zapisano go jako wersję roboczą.');
    } catch (e) {
      setError(e.message || 'Nie udało się przesłać obrazka.');
    } finally {
      setUploadingMedia('');
    }
  }

  async function saveCroppedMedia() {
    if (!cropEditor) return;
    setSavingCrop(true); setError(''); setMessage('');
    try {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = cropEditor.url;
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('Nie udało się wczytać obrazka do kadrowania.')); });
      const width = 1200, height = 900;
      const { sx, sy, sw, sh } = getCropSourceRect(
        image.naturalWidth, image.naturalHeight, width, height,
        cropEditor.zoom, cropEditor.x, cropEditor.y
      );
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Nie udało się przygotować kadru.');
      context.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .92));
      if (!blob) throw new Error('Nie udało się wyeksportować wykadrowanego obrazka.');
      const item = exercises.find(ex => ex.id === cropEditor.itemId);
      if (!item) throw new Error('Nie znaleziono ćwiczenia.');
      const path = item.id + '/' + cropEditor.field + '-crop-' + Date.now() + '.webp';
      const { error: uploadError } = await sb.storage.from('exercise-media').upload(path, blob, { upsert: true, contentType: 'image/webp', cacheControl: '31536000' });
      if (uploadError) throw uploadError;
      const { data: signedData, error: signedError } = await sb.storage.from('exercise-media').createSignedUrl(path, 3600);
      if (signedError) throw signedError;
      const current = mediaDrafts[item.id] || { photo1_url: '', photo2_url: '' };
      const next = { ...current, [cropEditor.field]: signedData.signedUrl };
      const { data: { user } } = await sb.auth.getUser();
      const { error: saveError } = await sb.from('exercise_media_drafts').upsert({
        exercise_id: item.id,
        photo1_url: getExerciseMediaStoragePath(next.photo1_url) || '',
        photo2_url: getExerciseMediaStoragePath(next.photo2_url) || '',
        updated_at: new Date().toISOString(), updated_by: user?.id || null
      }, { onConflict: 'exercise_id' });
      if (saveError) throw saveError;
      setMediaDrafts(currentDrafts => ({ ...currentDrafts, [item.id]: next }));
      setCropEditor(null);
      setMessage('Zapisano wykadrowany obrazek jako wersję roboczą. Opublikuj grafiki, aby zmiana była widoczna dla użytkowników.');
    } catch (e) {
      setError(e.message || 'Nie udało się zapisać kadru.');
    } finally { setSavingCrop(false); }
  }

  function beginCropDrag(event) {
    if (!cropEditor || savingCrop) return;
    const frame = event.currentTarget;
    const image = frame.querySelector('img');
    if (!image?.naturalWidth || !image?.naturalHeight) return;
    frame.setPointerCapture?.(event.pointerId);
    cropPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (cropPointersRef.current.size >= 2) {
      const points = [...cropPointersRef.current.values()].slice(0, 2);
      const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
      cropPinchRef.current = { distance: Math.max(1, distance), zoom: cropEditor.zoom };
      cropDragRef.current = null;
    } else {
      const rect = frame.getBoundingClientRect();
      cropDragRef.current = {
        pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        startCropX: cropEditor.x, startCropY: cropEditor.y,
        frameWidth: rect.width, frameHeight: rect.height,
        naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
        zoom: cropEditor.zoom,
      };
    }
    event.preventDefault();
  }

  function moveCropDrag(event) {
    if (!cropPointersRef.current.has(event.pointerId)) return;
    cropPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (cropPointersRef.current.size >= 2 && cropPinchRef.current) {
      const points = [...cropPointersRef.current.values()].slice(0, 2);
      const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
      const zoom = Math.min(5, Math.max(1, cropPinchRef.current.zoom * distance / cropPinchRef.current.distance));
      setCropEditor(current => current ? { ...current, zoom } : current);
      event.preventDefault();
      return;
    }

    const drag = cropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const scale = Math.max(drag.frameWidth / drag.naturalWidth, drag.frameHeight / drag.naturalHeight) * drag.zoom;
    const overflowX = Math.max(0, drag.naturalWidth * scale - drag.frameWidth);
    const overflowY = Math.max(0, drag.naturalHeight * scale - drag.frameHeight);
    const x = overflowX ? Math.min(100, Math.max(0, drag.startCropX - ((event.clientX - drag.startX) / overflowX) * 100)) : drag.startCropX;
    const y = overflowY ? Math.min(100, Math.max(0, drag.startCropY - ((event.clientY - drag.startY) / overflowY) * 100)) : drag.startCropY;
    setCropEditor(current => current ? { ...current, x, y } : current);
    event.preventDefault();
  }

  function endCropDrag(event) {
    cropPointersRef.current.delete(event.pointerId);
    if (cropPointersRef.current.size < 2) cropPinchRef.current = null;
    if (cropPointersRef.current.size === 1 && cropEditor) {
      const [pointerId, point] = [...cropPointersRef.current.entries()][0];
      const frame = event.currentTarget;
      const image = frame.querySelector('img');
      if (image?.naturalWidth && image?.naturalHeight) {
        const rect = frame.getBoundingClientRect();
        cropDragRef.current = {
          pointerId, startX: point.x, startY: point.y,
          startCropX: cropEditor.x, startCropY: cropEditor.y,
          frameWidth: rect.width, frameHeight: rect.height,
          naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
          zoom: cropEditor.zoom,
        };
      }
    } else {
      cropDragRef.current = null;
    }
  }

  async function toggleExercise(item) {
    await runSave(async () => {
      const { error: e } = await sb.from('exercises').update({ published: !item.published }).eq('id', item.id);
      if (e) throw e;
    }, 'Zmieniono status publikacji ćwiczenia.');
  }

  async function assign(e) {
    e.preventDefault();
    if (!selectedUnit || !assignExercise) return;
    await runSave(async () => {
      const { data: existing, error: readError } = await sb.from('plan_workout_exercises').select('position').eq('plan_workout_id', selectedUnit).order('position', { ascending: false }).limit(1);
      if (readError) throw readError;
      const { error: e } = await sb.from('plan_workout_exercises').insert({ plan_workout_id: selectedUnit, exercise_id: assignExercise, position: (existing?.[0]?.position ?? -1) + 1, sets: Number(assignSets) });
      if (e) throw e;
    }, 'Dodano ćwiczenie do jednostki treningowej.');
  }

  async function refreshUsers() {
    const { data, error: e } = await sb.functions.invoke('admin-management', { body: { action: 'list_users' } });
    if (e) {
      if (e.context?.status === 401) {
        setUsersError('Dla bezpieczeństwa potwierdź ponownie logowanie administratora.');
        return;
      }
      throw e;
    }
    setUsersError('');
    setUsers(data?.users || []);
  }

  async function reauthenticateAdmin() {
    await sb.auth.signOut();
    router.replace('/logowanie/');
  }

  async function grantAccess() {
    if (!selectedUser || saving) return;
    setSaving(true); setError(''); setMessage('');
    const { data, error: e } = await sb.functions.invoke('admin-management', { body: { action: 'grant_access', user_id: selectedUser } });
    setSaving(false);
    if (e || !data?.success) {
      if (e?.context?.status === 401) setUsersError('Dla bezpieczeństwa potwierdź ponownie logowanie administratora.');
      else setUsersError(e?.message || 'Nie udało się nadać dostępu.');
      return;
    }
    await refreshUsers();
    setMessage('Nadano 365 dni dostępu. Ważność do ' + new Date(data.ends_at).toLocaleDateString('pl-PL') + '.');
  }

  function openAccessEditor(user) {
    const periods = Array.isArray(user.access) ? user.access : [];
    const override = periods.find(p => p.source === 'admin_override');
    const active = periods.filter(p => p.source !== 'admin_override' && new Date(p.starts_at).getTime() <= Date.now() && new Date(p.ends_at).getTime() > Date.now()).sort((a,b) => new Date(b.ends_at)-new Date(a.ends_at));
    const currentEnd = override?.ends_at || active[0]?.ends_at || periods.filter(p => p.source !== 'admin_override').sort((a,b) => new Date(b.ends_at)-new Date(a.ends_at))[0]?.ends_at;
    const date = currentEnd ? new Date(currentEnd) : new Date();
    const localDate = new Date(date.getTime() - date.getTimezoneOffset()*60000).toISOString().slice(0,10);
    setAccessEditor(user); setAccessEditMode('date'); setAccessEditDate(localDate); setAccessEditDays('30');
  }

  async function saveAccessEdit() {
    if (!accessEditor || saving) return;
    let body;
    if (accessEditMode === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(accessEditDate) || (() => { const d = new Date(accessEditDate + 'T12:00:00'); return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== accessEditDate; })()) { setUsersError('Wybierz prawidłową datę.'); return; }
      body = { action: 'edit_access', user_id: accessEditor.id, mode: 'date', ends_at: new Date(accessEditDate + 'T23:59:59').toISOString() };
    } else {
      const days = Number(accessEditDays);
      if (!Number.isInteger(days) || days < 1 || days > 3650) { setUsersError('Podaj liczbę dni od 1 do 3650.'); return; }
      body = { action: 'edit_access', user_id: accessEditor.id, mode: 'extend', days };
    }
    const description = accessEditMode === 'date' ? `ustawić wygaśnięcie na ${new Date(accessEditDate + 'T12:00:00').toLocaleDateString('pl-PL')}` : `przedłużyć dostęp o ${accessEditDays} dni`;
    setUserActionConfirm({ action: 'edit_access', user: accessEditor, body, description });
    setAccessEditor(null);
  }

  async function performUserAction() {
    if (!userActionConfirm || saving) return;
    const { action, user } = userActionConfirm;
    setSaving(true); setUsersError(''); setError(''); setMessage('');
    try {
      const { data, error: invokeError } = await sb.functions.invoke('admin-management', {
        body: action === 'edit_access' ? userActionConfirm.body : { action, user_id: user.id }
      });
      if (invokeError) {
        if (invokeError.context?.status === 401) setUsersError('Dla bezpieczeństwa potwierdź ponownie logowanie administratora.');
        else setUsersError(invokeError.message || 'Nie udało się wykonać operacji.');
        return;
      }
      if (!data?.success) throw new Error(data?.error || 'Nie udało się wykonać operacji.');
      setUserActionConfirm(null);
      await refreshUsers();
      setMessage(action === 'revoke_access'
        ? 'Odebrano dostęp użytkownikowi: ' + (user.email || 'brak adresu e-mail') + '.'
        : action === 'edit_access'
          ? 'Zmieniono dostęp użytkownikowi: ' + (user.email || 'brak adresu e-mail') + '.'
          : 'Usunięto konto użytkownika: ' + (user.email || 'brak adresu e-mail') + '.');
    } catch (e) {
      setUsersError(e.message || 'Nie udało się wykonać operacji.');
    } finally {
      setSaving(false);
    }
  }

  async function addArticle(e) {
    e.preventDefault();
    await runSave(async () => {
      const { error: e } = await sb.from('content_items').insert({ ...article, title: article.title.trim(), body: article.body.trim(), published: false });
      if (e) throw e;
      setArticle({ kind: 'recovery', title: '', body: '' });
    }, 'Dodano materiał. Jest nieopublikowany.');
  }

  if (loading) return <AuthShell><p className="hint">Sprawdzam uprawnienia…</p></AuthShell>;

  return <AuthShell>
    <div className="admin-head"><div><h1>Panel administratora</h1><p className="hint">Zarządzaj planami, ćwiczeniami i materiałami.</p></div><button className="btn ghost small" onClick={() => router.push('/panel/')}>Wróć do panelu</button></div>
    {error && <div className="msg err" role="alert">{error}</div>}
    {message && <div className="msg ok" role="status">{message}</div>}
    <nav className="admin-tabs">
      <button className={tab === 'plans' ? 'active' : ''} onClick={() => setTab('plans')}>Plany i treningi</button>
      <button className={tab === 'exercises' ? 'active' : ''} onClick={() => setTab('exercises')}>Ćwiczenia</button>
      <button className={tab === 'media' ? 'active' : ''} onClick={() => setTab('media')}>Materiały ćwiczeń</button>
      <button className={tab === 'content' ? 'active' : ''} onClick={() => setTab('content')}>Jedzenie i regeneracja</button>
      <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>Użytkownicy i dostępy</button>
    </nav>

    {tab === 'plans' && <div className="admin-grid">
      <section className="training-card">
        <h2>Dodaj plan</h2>
        <form onSubmit={addPlan} className="admin-form">
          <label>Nazwa planu<input value={planName} onChange={e => setPlanName(e.target.value)} required maxLength={100}/></label>
          <label>Opis<textarea value={planDescription} onChange={e => setPlanDescription(e.target.value)} rows="3"/></label>
          <button className="btn" disabled={saving}>Dodaj plan</button>
        </form>
        <h3>Istniejące plany</h3>
        {plans.map(p => <div className="admin-list-row" key={p.id}><button onClick={() => setSelectedPlan(p.id)} className={selectedPlan === p.id ? 'chosen' : ''}>{p.name}</button><span>{p.published ? 'Opublikowany' : 'Szkic'}</span><button className="btn small ghost" onClick={() => togglePlan(p)} disabled={saving}>{p.published ? 'Ukryj' : 'Opublikuj'}</button></div>)}
      </section>
      <section className="training-card">
        <h2>Jednostki i ćwiczenia</h2>
        <label>Wybrany plan<select value={selectedPlan} onChange={e => setSelectedPlan(e.target.value)}><option value="">Wybierz plan</option>{plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <form onSubmit={addUnit} className="admin-form"><label>Nazwa jednostki<input value={unitName} onChange={e => setUnitName(e.target.value)} required placeholder="np. Trening A"/></label><button className="btn" disabled={saving || !selectedPlan}>Dodaj jednostkę</button></form>
        <label>Jednostka<select value={selectedUnit} onChange={e => setSelectedUnit(e.target.value)}><option value="">Wybierz jednostkę</option>{units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <form onSubmit={assign} className="admin-form">
          <label>Ćwiczenie<select value={assignExercise} onChange={e => setAssignExercise(e.target.value)} required><option value="">Wybierz ćwiczenie</option>{sortCoreExercises(exercises).map(x => <option key={x.id} value={x.id}>{getCoreExerciseNumber(x.id) ? `${getCoreExerciseNumber(x.id)}. ` : ''}{x.name}</option>)}</select></label>
          <label>Liczba serii<input type="number" min="1" max="10" value={assignSets} onChange={e => setAssignSets(e.target.value)}/></label>
          <button className="btn" disabled={saving || !selectedUnit}>Dodaj do jednostki</button>
        </form>
        <p className="hint">Publikuj plan dopiero po sprawdzeniu wszystkich jednostek i przypisanych ćwiczeń.</p>
      </section>
    </div>}

    {tab === 'exercises' && <div className="admin-grid">
      <section className="training-card"><h2>Kategorie ćwiczeń</h2><form onSubmit={addCategory} className="admin-form"><label>Nazwa kategorii<input value={categoryName} onChange={e => setCategoryName(e.target.value)} required/></label><button className="btn" disabled={saving}>Dodaj kategorię</button></form><p className="hint">{categories.map(x => x.name).join(' · ') || 'Brak kategorii'}</p><h2>Dodaj ćwiczenie</h2><form onSubmit={addExercise} className="admin-form">
        <label>Nazwa<input value={exercise.name} onChange={e => setExercise(v => ({...v,name:e.target.value}))} required maxLength={120}/></label>
        <label>Kategoria<select value={exercise.category_id} onChange={e => setExercise(v => ({...v,category_id:e.target.value}))}><option value="">Bez kategorii</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Instrukcja techniki<textarea rows="5" value={exercise.technique} onChange={e => setExercise(v => ({...v,technique:e.target.value}))}/></label>
        <div className="admin-two"><label>Przerwa (sek.)<input type="number" min="0" max="900" value={exercise.rest_seconds} onChange={e => setExercise(v => ({...v,rest_seconds:e.target.value}))}/></label><label>Powtórzenia od<input type="number" min="1" max="100" value={exercise.reps_min} onChange={e => setExercise(v => ({...v,reps_min:e.target.value}))}/></label><label>do<input type="number" min="1" max="100" value={exercise.reps_max} onChange={e => setExercise(v => ({...v,reps_max:e.target.value}))}/></label></div>
        <label>Zdjęcie 1 – adres URL<input type="url" value={exercise.photo1_url} onChange={e => setExercise(v => ({...v,photo1_url:e.target.value}))}/></label>
        <label>Zdjęcie 2 – adres URL<input type="url" value={exercise.photo2_url} onChange={e => setExercise(v => ({...v,photo2_url:e.target.value}))}/></label>
        <label>Film – adres URL<input type="url" value={exercise.video_url} onChange={e => setExercise(v => ({...v,video_url:e.target.value}))}/></label>
        <button className="btn" disabled={saving}>Zapisz ćwiczenie</button>
      </form></section>
      <section className="training-card"><h2>Biblioteka ćwiczeń ({exercises.length})</h2>{sortCoreExercises(exercises).map(x => <div className="admin-list-row" key={x.id}><span>{getCoreExerciseNumber(x.id) ? `${getCoreExerciseNumber(x.id)}. ` : ''}{x.name}</span><span>{x.published ? 'Opublikowane' : 'Szkic'}</span><button className="btn small ghost" onClick={() => toggleExercise(x)} disabled={saving}>{x.published ? 'Ukryj' : 'Opublikuj'}</button></div>)}
        <h2>Progresje, regresje i zamienniki</h2><form onSubmit={addExerciseLink} className="admin-form">
          <label>Ćwiczenie podstawowe<select value={linkBase} onChange={e => setLinkBase(e.target.value)} required><option value="">Wybierz ćwiczenie</option>{sortCoreExercises(exercises).map(x => <option key={x.id} value={x.id}>{getCoreExerciseNumber(x.id) ? `${getCoreExerciseNumber(x.id)}. ` : ''}{x.name}</option>)}</select></label>
          <label>Powiązane ćwiczenie<select value={linkRelated} onChange={e => setLinkRelated(e.target.value)} required><option value="">Wybierz ćwiczenie</option>{exercises.filter(x => x.id !== linkBase).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label>Rodzaj relacji<select value={linkKind} onChange={e => setLinkKind(e.target.value)}><option value="alternative">Zamiennik</option><option value="easier">Łatwiejsza wersja</option><option value="harder">Trudniejsza wersja</option></select></label>
          <button className="btn" disabled={saving || !linkBase || !linkRelated}>Zapisz relację</button>
        </form>
      </section>
    </div>}

    {tab === 'media' && <section className="training-card">
      <div className="admin-users-head"><div><h2>Materiały ćwiczeń</h2><p className="hint">Dodaj dwa obrazki, zapisz wersję roboczą, a następnie opublikuj je, aby pojawiły się w bibliotece i podczas treningu.</p></div><span className="badge">Grafiki</span></div>
      {categories.map(category => {
        const categoryItems = exercises.filter(item => item.category_id === category.id && item.published);
        const items = category.name === 'Brzuch' ? sortCoreExercises(categoryItems) : categoryItems;
        if (!items.length) return null;
        return <div key={category.id} className="exercise-media-category"><h3>{category.name}</h3>
          <div className="exercise-media-grid">{items.map(item => {
            const draft = mediaDrafts[item.id] || { photo1_url: '', photo2_url: '' };
            return <article className="exercise-media-card" key={item.id}>
              <h4>{item.name}</h4>
              <div className="admin-two">
                <label>Obrazek 1, wybierz plik<input type="file" accept="image/webp,image/png,image/jpeg" onChange={e => uploadMediaFile(item, 'photo1_url', e.target.files?.[0])}/></label>
                <label>Obrazek 2, wybierz plik<input type="file" accept="image/webp,image/png,image/jpeg" onChange={e => uploadMediaFile(item, 'photo2_url', e.target.files?.[0])}/></label>
              </div>
              <div className="exercise-media-preview">
                {['photo1_url','photo2_url'].map((field, index) => {
                  const url = draft[field] || (field === 'photo1_url' ? item.photo1_url : item.photo2_url);
                  return <div className="exercise-media-edit" key={field}>
                    {url ? <img src={url} alt={`${item.name}, obrazek ${index + 1}`} /> : <div>Obrazek {index + 1}, brak</div>}
                    {url && <button type="button" className="btn small ghost" onClick={() => setCropEditor({ itemId: item.id, field, url, zoom: 1, x: 50, y: 50 })}>Wykadruj obrazek {index + 1}</button>}
                  </div>;
                })}
              </div>
              <div className="admin-two">
                <button className="btn small ghost" onClick={() => saveMediaDraft(item)} disabled={saving || Boolean(uploadingMedia)}>Zapisz wersję roboczą</button>
                <button className="btn small" onClick={() => publishMedia(item)} disabled={saving || Boolean(uploadingMedia) || !draft.photo1_url || !draft.photo2_url}>Opublikuj grafiki</button>
              </div>
              <p className="hint">{item.photo1_url && item.photo2_url ? 'Grafiki są opublikowane.' : 'Grafiki nie są jeszcze opublikowane.'}</p>
            </article>;
          })}</div>
        </div>;
      })}
      <p className="hint">Publikuj grafiki osobno dla każdego ćwiczenia. Po publikacji pojawią się w bibliotece oraz na ekranie treningu.</p>
    </section>}

    {cropEditor && typeof document !== 'undefined' && createPortal(<div className="admin-crop-backdrop" role="dialog" aria-modal="true" aria-label="Kadrowanie obrazka">
      <section className="admin-crop-modal">
        <div className="admin-users-head"><div><h2>Kadruj obrazek</h2><p className="hint">Przeciągnij obraz palcem lub myszką, aby ustawić kadr. Możesz też użyć suwaków i przybliżenia.</p></div><button type="button" className="btn small ghost" onClick={() => setCropEditor(null)} disabled={savingCrop}>Zamknij</button></div>
        <div className="admin-crop-format"><span>Podgląd kadru</span><strong>4:3 · format domyślny</strong></div>
        <p className="hint">Na telefonie rozsuń lub zsuń dwa palce, aby przybliżyć albo oddalić obraz. Jednym palcem możesz przesuwać kadr.</p>
        <div
          className="admin-crop-frame"
          onPointerDown={beginCropDrag}
          onPointerMove={moveCropDrag}
          onPointerUp={endCropDrag}
          onPointerCancel={endCropDrag}
          onLostPointerCapture={endCropDrag}
        ><img
          src={cropEditor.url}
          alt="Podgląd kadrowania 4:3"
          draggable={false}
          onLoad={event => {
            const naturalWidth = event.currentTarget.naturalWidth;
            const naturalHeight = event.currentTarget.naturalHeight;
            if (naturalWidth > 0 && naturalHeight > 0) {
              setCropEditor(current => current ? { ...current, naturalWidth, naturalHeight } : current);
            } else {
              setError('Nie udało się odczytać wymiarów obrazka. Wybierz inny plik.');
            }
          }}
          onError={() => setError('Nie udało się wczytać obrazka do podglądu kadrowania. Sprawdź, czy plik jest nadal dostępny.')}
          style={(() => {
            const fallback = { '--crop-width': '100%', '--crop-height': '100%', '--crop-left': '0%', '--crop-top': '0%' };
            const width = cropEditor.naturalWidth;
            const height = cropEditor.naturalHeight;
            if (!(Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0 &&
              Number.isFinite(cropEditor.zoom) && cropEditor.zoom > 0)) return fallback;
            try {
              return getCropPreviewStyle(width, height, cropEditor.zoom, cropEditor.x, cropEditor.y);
            } catch {
              return fallback;
            }
          })()}
        /></div>
        <label>Przytnij / przybliż <strong>{cropEditor.zoom.toFixed(1)}×</strong><input aria-label="Przytnij lub przybliż obraz" type="range" min="1" max="5" step="0.1" value={cropEditor.zoom} onChange={e => setCropEditor(v => ({...v,zoom:Number(e.target.value)}))}/></label>
        <label>Przesuń kadr w poziomie <input aria-label="Przesunięcie kadru w poziomie" type="range" min="0" max="100" value={cropEditor.x} onChange={e => setCropEditor(v => ({...v,x:Number(e.target.value)}))}/></label>
        <label>Przesuń kadr w pionie <input aria-label="Przesunięcie kadru w pionie" type="range" min="0" max="100" value={cropEditor.y} onChange={e => setCropEditor(v => ({...v,y:Number(e.target.value)}))}/></label>
        <div className="admin-two"><button type="button" className="btn ghost" onClick={() => setCropEditor(v => ({...v,zoom:1,x:50,y:50}))} disabled={savingCrop}>Resetuj kadr</button><button type="button" className="btn" onClick={saveCroppedMedia} disabled={savingCrop}>{savingCrop ? 'Zapisuję…' : 'Zapisz wykadrowany obrazek'}</button></div>
        <p className="hint">Kadr zapisze się jako wersja robocza. Aby pokazać go w bibliotece, opublikuj grafiki ćwiczenia.</p>
      </section>
    </div>, document.body)}
    {tab === 'users' && <section className="training-card">
      <div className="admin-users-head"><div><h2>Użytkownicy ({users.length})</h2><p className="hint">Lista kont, okresy dostępu i zapisane zakupy.</p></div><button className="btn small ghost" onClick={() => runSave(refreshUsers, 'Odświeżono listę użytkowników.')} disabled={saving || usersLoading}>Odśwież</button></div>
      {usersError && <div className="msg err" role="alert">{usersError}{usersError.includes('potwierdź ponownie logowanie') && <button type="button" className="btn small ghost" style={{display:'block',marginTop:10}} onClick={reauthenticateAdmin}>Zaloguj się ponownie</button>}</div>}
      {usersLoading ? <p className="hint">Ładuję użytkowników…</p> : <>
      <div className="admin-form"><label>Wybierz użytkownika<select value={selectedUser} onChange={e => setSelectedUser(e.target.value)}><option value="">Wybierz konto</option>{users.map(u => <option key={u.id} value={u.id}>{u.nickname || u.email}, {u.email}</option>)}</select></label><button className="btn" onClick={grantAccess} disabled={saving || !selectedUser}>Nadaj 365 dni dostępu</button></div>
      <div className="admin-account-segments" role="group" aria-label="Filtr aktywności kont">
        <button type="button" className={userAccountFilter === 'active' ? 'active' : ''} onClick={() => setUserAccountFilter('active')}>Konta aktywne ({users.filter(u => u.is_active_account).length})</button>
        <button type="button" className={userAccountFilter === 'inactive' ? 'active' : ''} onClick={() => setUserAccountFilter('inactive')}>Konta nieaktywne ({users.filter(u => !u.is_active_account).length})</button>
      </div>
      <div className="admin-users-list">{users.filter(u => userAccountFilter === 'active' ? u.is_active_account : !u.is_active_account).map(u => {
        const now = Date.now();
        const allPeriods = Array.isArray(u.access) ? [...u.access].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)) : [];
        const periods = effectiveAccessRows(allPeriods).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
        const active = periods.filter(a => new Date(a.starts_at).getTime() <= now && new Date(a.ends_at).getTime() > now);
        const upcoming = periods.find(a => new Date(a.starts_at).getTime() > now);
        const latest = periods[periods.length - 1];
        const status = u.is_admin ? 'admin' : active.length ? 'active' : upcoming ? 'upcoming' : 'none';
        return <article key={u.id} className="admin-user-card">
          <strong className="admin-user-email">{u.email || 'Brak adresu e-mail'}</strong>
          <span>{u.nickname || 'Bez pseudonimu'}</span>
          <small>Konto utworzone: {new Date(u.created_at).toLocaleDateString('pl-PL')}</small>
          <div className="admin-user-activity">
            <span className={u.is_active_account ? 'is-active' : 'is-inactive'}>{u.is_active_account ? 'Konto aktywne' : 'Konto nieaktywne'}</span>
            <small>Ostatnie logowanie: {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('pl-PL') : 'nigdy'}</small>
            {!u.is_active_account && <small>Brak logowania od {u.days_since_activity} dni</small>}
          </div>
          <div className="admin-user-access">
            <span className={`admin-access-status ${status}`}>{status === 'admin' ? 'Konto administratora · chronione' : status === 'active' ? 'Dostęp aktywny' : status === 'upcoming' ? 'Dostęp zaplanowany' : 'Brak aktywnego dostępu'}</span>
            {active.length ? active.map((a, i) => <p key={i}>Dostęp od <strong>{new Date(a.starts_at).toLocaleDateString('pl-PL')}</strong> do <strong>{new Date(a.ends_at).toLocaleDateString('pl-PL')}</strong></p>)
              : upcoming ? <p>Dostęp od <strong>{new Date(upcoming.starts_at).toLocaleDateString('pl-PL')}</strong> do <strong>{new Date(upcoming.ends_at).toLocaleDateString('pl-PL')}</strong></p>
              : latest ? <p>Ostatni dostęp wygasł: <strong>{new Date(latest.ends_at).toLocaleDateString('pl-PL')}</strong></p>
              : <p>To konto nie ma przypisanego okresu dostępu.</p>}
            {allPeriods.length > 1 && <details><summary>Historia dostępu ({allPeriods.length})</summary>{allPeriods.map((a, i) => <p key={i}>{new Date(a.starts_at).toLocaleDateString('pl-PL')} – {new Date(a.ends_at).toLocaleDateString('pl-PL')} · {a.source || 'manual'}</p>)}</details>}
          </div>
          <small>Zakupy: {u.purchases?.length ? u.purchases.map((x,i) => <span key={i}>{x.amount_pln} zł · {x.status} </span>) : 'brak zapisanych zakupów'}</small>
          <div className="admin-two">
            <button type="button" className="btn small ghost" onClick={() => openAccessEditor(u)} disabled={saving || status === 'admin'}>Edytuj dostęp</button>
            <button type="button" className="btn small ghost" onClick={() => setUserActionConfirm({ action: 'revoke_access', user: u })} disabled={saving || status === 'none' || status === 'admin'}>Odbierz dostęp</button>
            <button type="button" className="btn small ghost" style={{color:'#b42345',borderColor:'#efb6c4'}} onClick={() => setUserActionConfirm({ action: 'delete_user', user: u })} disabled={saving || status === 'admin'}>Usuń konto</button>
          </div>
        </article>;
      })}</div>
      {!users.length && !usersLoading && !usersError && <p className="hint">Nie znaleziono żadnych kont użytkowników.</p>}
      {users.length > 0 && !usersLoading && !usersError && !users.some(u => userAccountFilter === 'active' ? u.is_active_account : !u.is_active_account) && <p className="hint">Brak kont w tej kategorii.</p>}
      </>}
    </section>}

    {tab === 'content' && <section className="training-card"><h2>Dodaj materiał</h2><form onSubmit={addArticle} className="admin-form admin-content-form">
      <label>Rodzaj<select value={article.kind} onChange={e => setArticle(v => ({...v,kind:e.target.value}))}><option value="recovery">Regeneracja</option><option value="recipe">Jedzenie</option></select></label>
      <label>Tytuł<input value={article.title} onChange={e => setArticle(v => ({...v,title:e.target.value}))} required/></label>
      <label>Treść<textarea rows="8" value={article.body} onChange={e => setArticle(v => ({...v,body:e.target.value}))} required/></label>
      <button className="btn" disabled={saving}>Dodaj materiał</button>
    </form></section>}
    {accessEditor && typeof document !== 'undefined' && createPortal(<div className="admin-crop-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !saving) setAccessEditor(null); }}><section className="admin-crop-modal" role="dialog" aria-modal="true" aria-labelledby="access-edit-title" style={{width:'min(100%,480px)'}}><h2 id="access-edit-title">Edytuj dostęp</h2><p className="hint">{accessEditor.email}</p><div className="admin-form"><label>Rodzaj zmiany<select value={accessEditMode} onChange={e => setAccessEditMode(e.target.value)}><option value="date">Ustaw datę wygaśnięcia</option><option value="extend">Przedłuż o określony czas</option></select></label>{accessEditMode === 'date' ? <label>Data wygaśnięcia<input type="date" value={accessEditDate} onChange={e => setAccessEditDate(e.target.value)} required /></label> : <label>Przedłuż o (dni)<input type="number" min="1" max="3650" value={accessEditDays} onChange={e => setAccessEditDays(e.target.value)} required /></label>}</div><div className="admin-two"><button type="button" className="btn ghost" onClick={() => setAccessEditor(null)} disabled={saving}>Anuluj</button><button type="button" className="btn" onClick={saveAccessEdit} disabled={saving}>Zapisz zmiany</button></div></section></div>, document.body)}
    {userActionConfirm && typeof document !== 'undefined' && createPortal((() => {
      const target = userActionConfirm.user;
      const periods = Array.isArray(target.access) ? [...target.access].sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at)) : [];
      const now = Date.now();
      const active = periods.filter(a => new Date(a.starts_at).getTime() <= now && new Date(a.ends_at).getTime() > now);
      const upcoming = periods.find(a => new Date(a.starts_at).getTime() > now);
      const latest = periods[periods.length - 1];
      const relevant = active[0] || upcoming;
      const accessDescription = relevant
        ? `Dostęp od ${new Date(relevant.starts_at).toLocaleDateString('pl-PL')} do ${new Date(relevant.ends_at).toLocaleDateString('pl-PL')}.`
        : latest
          ? `Brak aktywnego dostępu. Ostatni dostęp wygasł ${new Date(latest.ends_at).toLocaleDateString('pl-PL')}.`
          : 'To konto nie ma nadanego dostępu.';
      const deleting = userActionConfirm.action === 'delete_user';
      const editing = userActionConfirm.action === 'edit_access';
      return <div className="admin-crop-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !saving) setUserActionConfirm(null); }}>
        <section className="admin-crop-modal" role="dialog" aria-modal="true" aria-labelledby="user-action-title" style={{width:'min(100%,480px)'}}>
          <div><h2 id="user-action-title">{deleting ? 'Usunąć konto?' : editing ? 'Potwierdzić zmianę dostępu?' : 'Odebrać dostęp?'}</h2><p className="hint">{target.email || 'Brak adresu e-mail'}</p></div>
          <div className={deleting ? 'msg err' : 'msg ok'} style={{margin:0}}>
            <strong>{accessDescription}</strong>
            <p>{deleting
              ? 'Konto, profil i historia treningów zostaną trwale usunięte. Dane transakcyjne zostaną zachowane bez przypisania do konta. Tej operacji nie można cofnąć.'
               : editing ? `Czy na pewno chcesz ${userActionConfirm.description}? Zmiana od razu wpłynie na uprawnienia użytkownika.` : 'Użytkownik straci dostęp do platformy. Konto, historia treningów i zapisane zakupy pozostaną.'}</p>
          </div>
          <div className="admin-two">
            <button type="button" className="btn ghost" onClick={() => setUserActionConfirm(null)} disabled={saving}>Anuluj</button>
            <button type="button" className="btn" onClick={performUserAction} disabled={saving} style={deleting ? {background:'#c6284b',borderColor:'#c6284b'} : undefined}>
              {saving ? 'Wykonuję…' : deleting ? 'Tak, usuń konto' : editing ? 'Potwierdź zmianę' : 'Tak, odbierz dostęp'}
            </button>
          </div>
        </section>
      </div>;
    })(), document.body)}
  </AuthShell>;
}
