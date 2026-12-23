'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '../AuthShell';
import { getSupabase } from '../../lib/supabase';

export default function UstawieniaKonta() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [prefs, setPrefs] = useState({ notif_workout: true, notif_progress: true, notif_expiry: true, auto_pause_workout: true, rest_timer_sound: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingWorkoutPrefs, setSavingWorkoutPrefs] = useState(false);
  const [workoutPrefsMessage, setWorkoutPrefsMessage] = useState('');
  const [workoutPrefsError, setWorkoutPrefsError] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const sb = getSupabase();
      const { data: { user: current }, error: authError } = await sb.auth.getUser();
      if (authError || !current) { router.replace('/logowanie/'); return; }
      const { data: profile, error: profileError } = await sb.from('profiles')
        .select('notif_workout,notif_progress,notif_expiry,auto_pause_workout').eq('id', current.id).maybeSingle();
      if (!alive) return;
      setUser(current);
      let restTimerSound = true;
      try { restTimerSound = localStorage.getItem('treniuj_timer_sound') !== 'off'; } catch {}
      if (profileError) setError('Nie udało się wczytać ustawień powiadomień.');
      else setPrefs({
        notif_workout: profile?.notif_workout ?? true,
        notif_progress: profile?.notif_progress ?? true,
        notif_expiry: profile?.notif_expiry ?? true,
        auto_pause_workout: profile?.auto_pause_workout ?? true,
        rest_timer_sound: restTimerSound,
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

  async function saveWorkoutPrefs(e) {
    e.preventDefault();
    setSavingWorkoutPrefs(true); setWorkoutPrefsError(''); setWorkoutPrefsMessage('');
    const { error: saveError } = await getSupabase().from('profiles').update({ auto_pause_workout: prefs.auto_pause_workout }).eq('id', user.id);
    if (!saveError) {
      try { localStorage.setItem('treniuj_timer_sound', prefs.rest_timer_sound ? 'on' : 'off'); } catch {}
    }
    setSavingWorkoutPrefs(false);
    if (saveError) setWorkoutPrefsError('Nie udało się zapisać ustawienia. Spróbuj ponownie.');
    else setWorkoutPrefsMessage('Zapisano ustawienia treningu.');
  }

  async function changePassword(e) {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (!currentPassword) {
      setPasswordError('Wpisz aktualne hasło.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Nowe hasło musi mieć co najmniej 8 znaków.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Nowe hasła nie są takie same.');
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError('Nowe hasło musi być inne niż aktualne.');
      return;
    }

    setChangingPassword(true);
    try {
      const { error: changeError } = await getSupabase().auth.updateUser({
        password: newPassword,
        current_password: currentPassword,
      });
      if (changeError) {
        const reason = (changeError.message || '').toLowerCase();
        if (reason.includes('current password') || reason.includes('invalid_credentials') || reason.includes('incorrect')) {
          setPasswordError('Aktualne hasło jest nieprawidłowe.');
        } else if (reason.includes('weak_password') || reason.includes('password should')) {
          setPasswordError('Nowe hasło jest zbyt słabe. Użyj co najmniej 8 znaków.');
        } else {
          setPasswordError('Nie udało się zmienić hasła. Sprawdź aktualne hasło i spróbuj ponownie.');
        }
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordMessage('Hasło zostało zmienione. Od teraz możesz logować się nowym hasłem.');
    } catch (_error) {
      setPasswordError('Wystąpił problem podczas zmiany hasła. Spróbuj ponownie.');
    } finally {
      setChangingPassword(false);
    }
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
      <details className="settings-collapsible" open>
        <summary>Konto</summary>
        <div className="settings-collapsible-content">
          <div className="panel-row"><span>Adres e-mail</span><strong>{user?.email}</strong></div>
          <p className="hint">To konto jest używane do logowania i obsługi dostępu do Tren!uj.</p>
        </div>
      </details>

      <details className="settings-collapsible">
        <summary>Trening</summary>
        <div className="settings-collapsible-content">
          <p className="hint">Zarządzaj swoim treningiem. Twoje zapisane wyniki i cele pozostają bez zmian.</p>
          <form onSubmit={saveWorkoutPrefs} className="settings-section">
            <h2>Automatyczne wstrzymywanie treningu</h2>
            <p className="hint">Po 10 minutach poza kartą trening zostanie wstrzymany. Jeśli nie wrócisz przez kolejne 2 godziny, trening zostanie automatycznie zapisany i zakończony. Czas nieobecności nie będzie doliczany.</p>
            <label className="check"><input type="checkbox" checked={!!prefs.auto_pause_workout} onChange={e => setPrefs(p => ({ ...p, auto_pause_workout: e.target.checked }))} /><span>Włącz automatyczne wstrzymywanie i kończenie treningu</span></label>
            <label className="check"><input type="checkbox" checked={!!prefs.rest_timer_sound} onChange={e => setPrefs(p => ({ ...p, rest_timer_sound: e.target.checked }))} /><span>Odtwarzaj łagodny dźwięk po zakończeniu przerwy</span></label>
            <button className="btn small" disabled={savingWorkoutPrefs}>{savingWorkoutPrefs ? 'Zapisuję…' : 'Zapisz ustawienia'}</button>
            {workoutPrefsMessage && <div className="msg ok" role="status">{workoutPrefsMessage}</div>}
            {workoutPrefsError && <div className="msg err" role="alert">{workoutPrefsError}</div>}
          </form>
          <div className="settings-quick-links">
            <a className="btn ghost small" href="/postepy/">Twoje cele i postępy</a>
            <a className="btn ghost small" href="/technika/">Biblioteka ćwiczeń i progresje</a>
            <a className="btn ghost small" href="/kalendarz/">Kalendarz treningów</a>
          </div>
        </div>
      </details>

      <details className="settings-collapsible">
        <summary>Powiadomienia</summary>
        <div className="settings-collapsible-content">
      <form onSubmit={savePrefs} className="settings-section">
        <h2>Preferencje powiadomień</h2>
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
        </div>
      </details>
      <details className="settings-collapsible">
        <summary>Bezpieczeństwo</summary>
        <div className="settings-collapsible-content">
          <details className="settings-collapsible"><summary>Zmiana hasła</summary><div className="settings-collapsible-content"><div className="settings-section">
        <h2>Zmiana hasła</h2>
        <p className="hint">Pamiętasz aktualne hasło? Możesz zmienić je poniżej. Jeśli go nie pamiętasz, ustaw nowe przez link wysłany na e-mail.</p>
        <p style={{ margin: '0 0 18px' }}>
          <a href="/zapomniane-haslo/" style={{ color: 'var(--pink-dark)', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: '3px' }}>
            Nie pamiętasz aktualnego hasła? Wyślij link do ustawienia nowego
          </a>
        </p>
        {passwordMessage && <div className="msg ok" role="status">{passwordMessage}</div>}
        {passwordError && <div className="msg err" role="alert">{passwordError}</div>}
        <form onSubmit={changePassword}>
          <div className="field">
            <label htmlFor="current-password">Aktualne hasło</label>
            <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="new-password">Nowe hasło (min. 8 znaków)</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="confirm-new-password">Powtórz nowe hasło</label>
            <input id="confirm-new-password" type="password" autoComplete="new-password" minLength={8} value={confirmNewPassword} onChange={e => setConfirmNewPassword(e.target.value)} required />
          </div>
          <button className="btn small" type="submit" disabled={changingPassword}>{changingPassword ? 'Zmieniam hasło…' : 'Zmień hasło'}</button>
        </form>
      </div></div></details>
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
        </div>
      </details>
    </AuthShell>
  );
}