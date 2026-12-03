import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';

// One place that registers GSAP's React hook, so every animated component imports from here.
gsap.registerPlugin(useGSAP);

// Everything animated runs inside gsap.matchMedia() with this query, so visitors who ask their
// system for reduced motion get the finished layout with no movement.
export const MOTION_OK = '(prefers-reduced-motion: no-preference)';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export { gsap, useGSAP };
