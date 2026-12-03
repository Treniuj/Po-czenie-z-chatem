'use client';

export default function GlobalError({ reset }) {
  return (
    <html lang="pl">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f7f7f8', color: '#171717', fontFamily: 'system-ui, sans-serif' }}>
        <main style={{ width: 'min(100%, 520px)', padding: 28, border: '1px solid #e5e5e5', borderRadius: 20, background: '#fff' }}>
          <p style={{ color: '#e91e8c', fontWeight: 800 }}>TREN!UJ</p>
          <h1>Strona chwilowo nie odpowiada</h1>
          <p style={{ color: '#666', lineHeight: 1.6 }}>Wystąpił nieoczekiwany błąd. Odśwież stronę lub spróbuj ponownie.</p>
          <button onClick={() => reset()} style={{ padding: '12px 18px', border: 0, borderRadius: 12, background: '#ed2b91', color: '#fff', fontWeight: 700 }}>Spróbuj ponownie</button>
        </main>
      </body>
    </html>
  );
}
