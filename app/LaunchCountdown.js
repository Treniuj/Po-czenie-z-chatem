'use client';

import { useEffect } from 'react';

const PROMO_END = Date.parse('2027-01-16T00:00:00+01:00');

export default function LaunchCountdown() {
  useEffect(() => {
    const price = document.getElementById('launch-price');
    const timer = document.getElementById('launch-countdown');
    const floatingPrice = document.getElementById('launch-floating-price');
    const ctaCopy = document.getElementById('launch-cta-copy');

    if (!price || !timer || !floatingPrice || !ctaCopy) return undefined;

    const render = () => {
      const remaining = PROMO_END - Date.now();
      const active = remaining > 0;

      if (!active) {
        price.innerHTML = '<strong>119 zł</strong><br><small>Cena regularna. 365 dni dostępu. Jednorazowa płatność, bez automatycznego odnawiania.</small>';
        timer.innerHTML = '<span style="color:#b83268;font-weight:700">Cena premierowa zakończona</span>';
        floatingPrice.textContent = '119 zł';
        ctaCopy.textContent = 'Cena regularna 119 zł. 365 dni dostępu, jedna płatność, bez automatycznego odnawiania.';
        return;
      }

      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      const parts = [
        [days, 'dni'],
        [hours, 'godz.'],
        [minutes, 'min'],
        [seconds, 'sek.'],
      ];

      price.innerHTML = '<strong>89 zł</strong><br><small>Cena premierowa do 15 stycznia 2027 r. Potem 119 zł. 365 dni dostępu. Jednorazowa płatność, bez automatycznego odnawiania.</small>';
      timer.innerHTML = `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:4px">
        <span style="font-size:13px;color:#555;margin-right:2px">Koniec ceny premierowej za:</span>
        ${parts.map(([value, label]) => `<span style="min-width:54px;padding:8px 9px;border:1px solid #f1c5d6;border-radius:11px;background:#fff7fa;text-align:center;display:inline-block">
          <strong style="display:block;color:#d63384;font-size:21px;line-height:1.1;font-weight:800;font-variant-numeric:tabular-nums">${String(value).padStart(2, '0')}</strong>
          <small style="display:block;color:#666;font-size:10px;line-height:1.2;text-transform:uppercase;letter-spacing:.04em">${label}</small>
        </span>`).join('')}
      </div>`;
      floatingPrice.textContent = '89 zł';
      ctaCopy.textContent = 'Cena premierowa 89 zł do 15 stycznia 2027 r. Potem 119 zł. 365 dni dostępu, jedna płatność, bez automatycznego odnawiania.';
    };

    render();
    const interval = window.setInterval(render, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return null;
}
