'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function CookieNotice() {
  const [visible, setVisible] = useState(true);
  return (
    <>
      {visible && <aside className="cookie-notice" aria-label="Informacja o plikach cookies">
        <div className="cookie-notice-copy">
          <strong>Dbamy o prywatność</strong>
          <p>Tren!uj używa pamięci przeglądarki niezbędnej do działania logowania. Obecnie nie uruchamiamy opcjonalnych narzędzi analitycznych ani reklamowych. Szczegóły znajdziesz w <Link href="/polityka-cookies/">polityce cookies</Link>.</p>
        </div>
        <div className="cookie-notice-actions">
          <button type="button" className="btn small" onClick={() => setVisible(false)}>Rozumiem</button>
          <Link className="cookie-notice-link" href="/polityka-cookies/">Szczegóły</Link>
        </div>
      </aside>}
      {!visible && <button type="button" className="cookie-settings" onClick={() => setVisible(true)} aria-label="Otwórz informację o cookies">Cookies</button>}
    </>
  );
}
