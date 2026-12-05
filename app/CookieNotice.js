'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const STORAGE_KEY = 'trenuj-cookie-notice-dismissed';

export default function CookieNotice() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(STORAGE_KEY) !== '1');
    } catch {
      // If browser storage is unavailable, keep the notice visible.
    }
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // The notice can still be dismissed for the current page view.
    }
    setVisible(false);
  }

  function reopen() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Reopening remains available for the current page view.
    }
    setVisible(true);
  }

  return (
    <>
      {visible && <aside className="cookie-notice" aria-label="Informacja o plikach cookies">
        <div className="cookie-notice-copy">
          <strong>Dbamy o prywatność</strong>
          <p>Tren!uj używa pamięci przeglądarki niezbędnej do działania logowania. Obecnie nie uruchamiamy opcjonalnych narzędzi analitycznych ani reklamowych. Szczegóły znajdziesz w <Link href="/polityka-cookies/">polityce cookies</Link>.</p>
        </div>
        <div className="cookie-notice-actions">
          <button type="button" className="btn small" onClick={dismiss}>Rozumiem</button>
          <Link className="cookie-notice-link" href="/polityka-cookies/">Szczegóły</Link>
        </div>
      </aside>}
      {!visible && <button type="button" className="cookie-settings" onClick={reopen} aria-label="Otwórz informację o cookies">Cookies</button>}
    </>
  );
}
