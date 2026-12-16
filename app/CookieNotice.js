'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function CookieNotice() {
  const [visible, setVisible] = useState(true);

  return (
    <>
      {visible && <aside className="cookie-notice" aria-label="Informacja o plikach cookies">
        <div className="cookie-notice-copy">
          <strong>Informacja o pamięci przeglądarki</strong>
          <p>Tren!uj używa localStorage do utrzymania sesji logowania. Nie uruchamiamy na tej stronie opcjonalnej analityki ani reklam. Szczegóły: <Link href="/polityka-cookies/">polityka cookies</Link>.</p>
        </div>
        <div className="cookie-notice-actions">
          <button type="button" className="btn small" onClick={() => setVisible(false)}>Zamknij</button>
          <Link className="cookie-notice-link" href="/polityka-cookies/">Szczegóły</Link>
        </div>
      </aside>}
      {!visible && <button type="button" className="cookie-settings" onClick={() => setVisible(true)} aria-label="Otwórz informację o pamięci przeglądarki">Cookies</button>}
    </>
  );
}
