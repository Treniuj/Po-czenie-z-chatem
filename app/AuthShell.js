'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AuthShell({ children }) {
  const pathname = usePathname();
  const showPanelButton = pathname !== '/panel' && pathname !== '/panel/';
  return (
    <>
      <div className="auth-top">
        <Link className="logo" href="/">Tren<b>!</b>uj</Link>
      </div>
      <main className="auth-wrap">
        <div className="auth-card">{children}</div>
      </main>
      {showPanelButton && (
        <Link className="floating-panel-home" href="/panel/" aria-label="Wróć do panelu głównego">
          <span aria-hidden="true">⌂</span> Wróć do panelu
        </Link>
      )}
    </>
  );
}
