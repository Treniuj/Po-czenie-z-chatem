'use client';

import { useEffect, useState } from 'react';

const SITE_URL = 'https://treniuj.pl/';

export default function OpenOutsideInstagramPage() {
  const [platform, setPlatform] = useState('other');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) setPlatform('android');
    else if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) setPlatform('ios');
  }, []);

  function openChrome() {
    window.location.href = 'intent://treniuj.pl/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Ftreniuj.pl%2F;end';
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(SITE_URL);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const buttonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 50,
    padding: '12px 18px',
    border: 0,
    borderRadius: 12,
    background: '#e83e8c',
    color: '#fff',
    fontSize: 16,
    fontWeight: 800,
    textDecoration: 'none',
    cursor: 'pointer',
  };

  return (
    <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 22, background: '#f7f7f8' }}>
      <section style={{ width: '100%', maxWidth: 430, padding: 26, borderRadius: 20, background: '#fff', boxShadow: '0 12px 40px rgba(0,0,0,.08)' }}>
        <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: '-1.5px', marginBottom: 10 }}>Tren<span style={{ color: '#e83e8c' }}>!</span>uj</div>
        <h1 style={{ fontSize: 23, lineHeight: 1.2, margin: '0 0 12px' }}>Otwórz Tren!uj poza Instagramem</h1>
        {platform === 'android' ? (
          <>
            <p style={{ color: '#555', lineHeight: 1.55 }}>Kliknij poniżej. Spróbujemy otworzyć stronę bezpośrednio w Chrome.</p>
            <button type="button" onClick={openChrome} style={buttonStyle}>Otwórz w Chrome</button>
            <p style={{ color: '#777', fontSize: 13, lineHeight: 1.5, marginTop: 14 }}>Jeśli Chrome się nie otworzy, użyj menu ⋯ w Instagramie i wybierz otwarcie w przeglądarce zewnętrznej.</p>
          </>
        ) : platform === 'ios' ? (
          <>
            <p style={{ color: '#555', lineHeight: 1.55 }}>Instagram na iPhonie nie pozwala stronie wymusić otwarcia Safari. Zrób tak:</p>
            <ol style={{ color: '#333', lineHeight: 1.8, paddingLeft: 22 }}>
              <li>Stuknij menu ⋯ w prawym górnym rogu.</li>
              <li>Wybierz „Otwórz w przeglądarce”.</li>
            </ol>
            <button type="button" onClick={copyAddress} style={buttonStyle}>{copied ? 'Skopiowano adres strony' : 'Skopiuj adres treniuj.pl'}</button>
            <p style={{ color: '#777', fontSize: 13, lineHeight: 1.5, marginTop: 14 }}>Jeśli nie widzisz tej opcji, skopiuj adres i wklej go w Safari.</p>
          </>
        ) : (
          <>
            <p style={{ color: '#555', lineHeight: 1.55 }}>Przejdź bezpośrednio na stronę Tren!uj.</p>
            <a href={SITE_URL} style={buttonStyle}>Przejdź do Tren!uj</a>
          </>
        )}
      </section>
    </main>
  );
}
