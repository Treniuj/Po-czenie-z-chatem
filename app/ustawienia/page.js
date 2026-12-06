'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function UstawieniaKonta() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [prefs, setPrefs] = useState({ notif_workout: true, notif_progress: true, notif_expiry: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const sb = getSupabase();
      const { data: { user: current }, error: authError } = await sb.auth.getUser();
      if (authError || !current) { router.replace('/logowanie/'); return; }
      const { data: profile, error: profileError } = await sb.from('profiles')
        .select('notif_workout,notif_progress,notif_expiry').eq('id', current.id).maybeSingle();
      if (!alive) return;
      setUser(current);
      if (profileError) setError('Nie udało się wczytać ustawień powiadomień.');
      else setPrefs({
        notif_workout: profile?.notif_workout ?? true,
        notif_progress: profile?.notif_progress ?? true,
        notif_expiry: profile?.notif_expiry ?? true,
      });
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [router]);

  async function savePrefs(e) {
    e.preventDefault();
    setSaving(true); setError(''); setMessage('');
    const { error: saveError } = await getSupabase().from('profiles').update(prefs).eq('id', user.id);
    setSaving(false);
    if (saveError) setError('Nie udało się zapisać ustawień. Spróbuj ponownie.');
    else setMessage('Zapisano preferencje. Wysyłka e-maili zostanie aktywowana po skonfigurowaniu nadawcy wiadomości.');
  }

  async function deleteAccount(e) {
    e.preventDefault();
    setError(''); setMessage('');
    if (confirmText !== 'USUŃ KONTO') { setError('Wpisz dokładnie: USUŃ KONTO.'); return; }
    if (!password) { setError('Wpisz aktualne hasło, aby potwierdzić swoją tożsamość.'); return; }
    setDeleting(true);
    const sb = getSupabase();
    const { error: reauthError } = await sb.auth.signInWithPassword({ email: user.email, password });
    if (reauthError) { setDeleting(false); setError('Hasło jest nieprawidłowe. Konto nie zostało usunięte.'); return; }
    const { error: invokeError } = await sb.functions.invoke('delete-own-account', { body: { confirm: 'DELETE_MY_ACCOUNT' } });
    if (invokeError) { setDeleting(false); setError('Nie udało się usunąć konta. Spróbuj ponownie lub napisz do mnie.'); return; }
    await sb.auth.signOut();
    router.replace('/');
  }

  if (loading) return <AuthShell wide><p className="hint">Ładuję ustawienia…</p></AuthShell>;

  return (
    <AuthShell wide>
      <div className="training-top"><h1>Ustawienia konta</h1><a className="btn ghost small" href="/panel/">Wróć do panelu →</a></div>
      <p className="hint">Tutaj ustawisz powiadomienia i zarządzisz swoimi danymi.</p>
      <div className="panel-row"><span>Adres e-mail</span><strong>{user?.email}</strong></div>
      <form onSubmit={savePrefs} className="settings-section">
        <h2>Powiadomienia</h2>
        <p className="hint">Wybierz, o czym chcesz otrzymywać ode mnie wiadomości e-mail, gdy uruchomię ich wysyłkę.</p>
        {[
          ['notif_workout', 'Przypomnienia o treningu'],
          ['notif_progress', 'Informacje o postępach i nowych sugestiach'],
          ['notif_expiry', 'Informacja o kończącym się dostępie'],
        ].map(([key, label]) => <label className="check" key={key}>
          <input type="checkbox" checked={!!prefs[key]} onChange={e => setPrefs(p => ({ ...p, [key]: e.target.checked }))} />
          <span>{label}</span>
        </label>)}
        <button className="btn small" disabled={saving}>{saving ? 'Zapisuję…' : 'Zapisz ustawienia'}</button>
      </form>
      {message && <div className="msg ok" role="status">{message}</div>}
      {error && <div className="msg err" role="alert">{error}</div>}
      <div className="settings-section settings-danger">
        <h2>Usunięcie konta i danych</h2>
        <p>Możesz usunąć swoje konto oraz powiązane z nim dane profilu, treningów, celów i dostępu. Operacja jest nieodwracalna. Nie usunie danych innych użytkowników ani treści platformy.</p>
        <p>Minimalny zapis transakcji może zostać zachowany bez powiązania z Twoim kontem, jeżeli jest to potrzebne do rozliczeń lub obrony roszczeń.</p>
        <form onSubmit={deleteAccount}>
          <div className="field">
            <label htmlFor="delete-password">Aktualne hasło</label>
            <input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="delete-confirm">Wpisz USUŃ KONTO, aby potwierdzić</label>
            <input id="delete-confirm" type="text" value={confirmText} onChange={e => setConfirmText(e.target.value)} />
          </div>
          <button className="btn danger" disabled={deleting}>{deleting ? 'Usuwam konto…' : 'Usuń moje konto i dane'}</button>
        </form>
      </div>
    </AuthShell>
  );
}