import Link from 'next/link';
import AuthShell from './AuthShell';

export default function NotFound() {
  return (
    <AuthShell>
      <h1>Nie znaleziono strony</h1>
      <p className="hint">Wygląda na to, że ten adres jest nieaktualny albo strona nie istnieje.</p>
      <Link className="btn" href="/">Wróć na stronę główną</Link>
    </AuthShell>
  );
}
