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
        <h1 style={{ fontSize: 25, lineHeight: 1.2, margin: '0 0 12px' }}>Przejdź do treniuj.pl</h1>
        {platform === 'android' ? (
          <button type="button" onClick={openChrome} style={buttonStyle}>Przejdź do treniuj.pl</button>
        ) : platform === 'ios' ? (
          <>
            <p style={{ color: '#555', lineHeight: 1.55 }}>Aby otworzyć stronę w Safari, wybierz menu ⋯ w Instagramie, a następnie „Otwórz w przeglądarce”.</p>
            <button type="button" onClick={copyAddress} style={buttonStyle}>{copied ? 'Adres skopiowany' : 'Skopiuj adres treniuj.pl'}</button>
          </>
        ) : (
          <a href={SITE_URL} style={buttonStyle}>Przejdź do treniuj.pl</a>
        )}
      </section>
    </main>
  );
}
