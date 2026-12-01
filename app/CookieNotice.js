'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const KEY = 'trenuj_cookie_notice_v1';

export default function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try { setVisible(window.localStorage.getItem(KEY) !== 'seen'); }
    catch { setVisible(true); }
  }, []);

  function close() {
    try { window.localStorage.setItem(KEY, 'seen'); } catch {}
    setVisible(false);
  }

  function reopen() {
    setVisible(true);
  }

  return (
    <>
      {visible && <aside className="cookie-notice" aria-label="Informacja o plikach cookies">
        <div className="cookie-notice-copy">
          <strong>Dbamy o prywatność</strong>
          <p>Tren!uj używa pamięci przeglądarki niezbędnej do działania logowania i zapamiętania ustawień. Obecnie nie uruchamiamy opcjonalnych narzędzi analitycznych ani reklamowych. Szczegóły znajdziesz w <Link href="/polityka-cookies/">polityce cookies</Link>.</p>
        </div>
        <div className="cookie-notice-actions">
          <button type="button" className="btn small" onClick={close}>Rozumiem</button>
          <Link className="cookie-notice-link" href="/polityka-cookies/">Szczegóły</Link>
        </div>
      </aside>}
      {!visible && <button type="button" className="cookie-settings" onClick={reopen} aria-label="Otwórz informację o cookies">Cookies</button>}
    </>
  );
}
