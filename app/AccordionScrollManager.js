'use client';

import { useEffect } from 'react';

const INTERACTION_SELECTOR = 'summary, [aria-expanded]';

export default function AccordionScrollManager() {
  useEffect(() => {
    let interactionId = 0;

    function handleClick(event) {
      const trigger = event.target instanceof Element
        ? event.target.closest(INTERACTION_SELECTOR)
        : null;
      if (!trigger) return;

      const currentInteraction = ++interactionId;
      window.setTimeout(() => {
        if (currentInteraction !== interactionId || !trigger.isConnected) return;

        let expandedTarget = null;
        if (trigger.matches('summary')) {
          const details = trigger.closest('details');
          if (details?.open) expandedTarget = details;
        } else if (trigger.getAttribute('aria-expanded') === 'true') {
          expandedTarget = trigger.closest('[data-accordion], details') || trigger.parentElement;
        }

        if (!expandedTarget) return;

        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        expandedTarget.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
          inline: 'nearest',
        });
      }, 360);
    }

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      interactionId += 1;
    };
  }, []);

  return null;
}
