'use client';

import Link from 'next/link';

export default function Error({ reset }) {
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <section style={{ width: 'min(100%, 520px)', padding: 28, border: '1px solid #e5e5e5', borderRadius: 20, background: '#fff', color: '#171717' }}>
        <p style={{ color: '#e91e8c', fontWeight: 700, letterSpacing: 1 }}>TREN!UJ</p>
        <h1 style={{ fontSize: 28, margin: '8px 0 12px' }}>Coś poszło nie tak</h1>
        <p style={{ color: '#666', lineHeight: 1.6 }}>Nie udało się wyświetlić tej części strony. Twoje zapisane treningi nie powinny przez to zniknąć.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 22 }}>
          <button onClick={() => reset()} style={{ padding: '12px 18px', border: 0, borderRadius: 12, background: '#ed2b91', color: '#fff', fontWeight: 700 }}>Spróbuj ponownie</button>
          <Link href="/panel/" style={{ padding: '12px 18px', border: '1px solid #ddd', borderRadius: 12, textDecoration: 'none' }}>Wróć do panelu</Link>
        </div>
      </section>
    </main>
  );
}
