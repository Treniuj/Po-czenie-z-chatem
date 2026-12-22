'use client';

import { useEffect } from 'react';

const PROMO_END = Date.parse('2027-01-16T00:00:00+01:00');

export default function LaunchCountdown() {
  useEffect(() => {
    const ids = ['promo-days', 'promo-hours', 'promo-minutes', 'promo-seconds'];
    const nodes = ids.map((id) => document.getElementById(id));
    const banner = document.getElementById('launch-countdown');
    const currentPrice = document.getElementById('launch-current-price');
    const regularPrice = document.getElementById('launch-regular-price');
    const discount = document.getElementById('launch-discount');
    const floatingPrice = document.getElementById('launch-floating-price');
    const floatingRegular = document.getElementById('launch-floating-regular');
    const floatingDiscount = document.getElementById('launch-floating-discount');
    const ctaCopy = document.getElementById('launch-cta-copy');

    if (!banner || nodes.some((node) => !node) || !currentPrice || !regularPrice || !discount) return undefined;

    const render = () => {
      const remaining = Math.max(0, PROMO_END - Date.now());
      if (remaining === 0) {
        banner.innerHTML = '<strong class="promo-ended">Promocja zakończona</strong>';
        currentPrice.textContent = '119 zł';
        regularPrice.hidden = true;
        discount.hidden = true;
        if (floatingPrice) floatingPrice.textContent = '119 zł';
        if (floatingRegular) floatingRegular.hidden = true;
        if (floatingDiscount) floatingDiscount.hidden = true;
        if (ctaCopy) ctaCopy.textContent = 'Cena regularna 119 zł. Dostęp na 365 dni, jednorazowa płatność.';
        return false;
      }
      const values = [
        Math.floor(remaining / 86400000),
        Math.floor((remaining % 86400000) / 3600000),
        Math.floor((remaining % 3600000) / 60000),
        Math.floor((remaining % 60000) / 1000),
      ];
      values.forEach((value, index) => { nodes[index].textContent = String(value).padStart(2, '0'); });
      if (floatingPrice) floatingPrice.textContent = '89 zł';
      return true;
    };

    render();
    const interval = window.setInterval(() => {
      if (!render()) window.clearInterval(interval);
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return null;
}
