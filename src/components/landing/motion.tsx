import { useRef, useState, type ReactNode } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, MOTION_OK, prefersReducedMotion } from '@/lib/motion';

gsap.registerPlugin(ScrollTrigger);

// Fades and lifts its children into place the first time they scroll into view.
export const Reveal = ({ children, delay = 0, className = '', as: Tag = 'div' }: {
  children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' | 'section' | 'p' | 'h2';
}) => {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.from(el, {
        opacity: 0, y: 26, duration: 0.9, delay: delay / 1000, ease: 'power3.out', clearProps: 'opacity,transform',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
    });
  }, { scope: ref });
  return <Tag ref={ref as never} className={className}>{children}</Tag>;
};

// Counts up to `to` the first time it is visible. The finished number is in the page from the start,
// so it is also what reduced-motion visitors see.
export const Counter = ({ to, prefix = '', suffix = '', duration = 1.4 }: {
  to: number; prefix?: string; suffix?: string; duration?: number;
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    const fmt = (v: number) => `${prefix}${Math.round(v).toLocaleString()}${suffix}`;
    el.textContent = fmt(to);
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const n = { v: 0 };
      el.textContent = fmt(0);
      gsap.to(n, {
        v: to, duration, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(n.v); },
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      });
    });
  }, { scope: ref, dependencies: [to, prefix, suffix, duration] });
  return <span ref={ref} className="tabular-nums" />;
};

// 0..1 progress of an element through the viewport, for scroll-linked drawing.
export const useScrollProgress = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [p, setP] = useState(prefersReducedMotion() ? 1 : 0);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      ScrollTrigger.create({
        trigger: el, start: 'top 70%', end: 'bottom 20%',
        onUpdate: (self) => setP(Math.round(self.progress * 100) / 100),
      });
    });
  }, { scope: ref });
  return [ref, p] as const;
};
