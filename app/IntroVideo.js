'use client';

import { useEffect } from 'react';

export default function IntroVideo() {
  useEffect(() => {
    const preview = document.querySelector('#intro-video .intro-video-preview');
    if (!preview) return;

    const play = () => {
      const frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/9NWbbCZpn0E?autoplay=1&rel=0';
      frame.title = 'Poznaj platformę Tren!uj';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
      preview.replaceWith(frame);
    };

    const onKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        play();
      }
    };

    preview.addEventListener('click', play);
    preview.addEventListener('keydown', onKeyDown);
    return () => {
      preview.removeEventListener('click', play);
      preview.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return null;
}
