import { type RefObject } from 'react';
import { gsap, useGSAP, MOTION_OK } from '@/lib/motion';

// Fades the first rows of a table in one after another, once, the first time its data is ready.
export function useStaggerIn(scope: RefObject<HTMLElement>, selector: string, ready: boolean) {
  useGSAP(() => {
    const root = scope.current;
    if (!ready || !root || root.dataset.staggered) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const rows = Array.from(root.querySelectorAll<HTMLElement>(selector)).slice(0, 30);
      if (!rows.length) return;
      root.dataset.staggered = 'true';
      gsap.from(rows, { opacity: 0, y: 8, duration: 0.4, ease: 'power2.out', stagger: 0.025, clearProps: 'opacity,transform' });
    });
  }, { scope, dependencies: [ready] });
}
