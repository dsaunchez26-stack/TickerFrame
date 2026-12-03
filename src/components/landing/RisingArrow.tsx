import { useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, useGSAP, MOTION_OK } from '@/lib/motion';

gsap.registerPlugin(ScrollTrigger);

// A price-chart style path, as fractions of the box (x from the left, y from the top), climbing from the lower left to the upper right.
const POINTS: Array<[number, number]> = [
  [0.04, 0.9], [0.17, 0.77], [0.27, 0.83], [0.41, 0.6], [0.51, 0.66], [0.66, 0.4], [0.75, 0.46], [0.9, 0.14],
];

// A green arrow that draws itself up across the photo, tip last. Decorative (aria-hidden). It draws once after the
// photo has built, fades as the hero scrolls away, and is simply shown finished for people who ask for reduced motion.
export const RisingArrow = ({ className }: { className?: string }) => {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Measure the box so the arrowhead keeps its shape (the path itself is plain fractions).
  useGSAP(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, { scope: box });

  const { w, h } = size;
  const pts = POINTS.map(([x, y]) => [x * w, y * h] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [tx, ty] = pts[pts.length - 1] ?? [0, 0];
  const [px, py] = pts[pts.length - 2] ?? [0, 0];
  const angle = (Math.atan2(ty - py, tx - px) * 180) / Math.PI;

  useGSAP(() => {
    if (!w) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const line = box.current?.querySelector<SVGPathElement>('.ra-line');
      const head = box.current?.querySelector<SVGGElement>('.ra-head');
      if (!line || !head) return;
      const len = line.getTotalLength();
      gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
      gsap.set(head, { opacity: 0, scale: 0.4, transformOrigin: '0 0' });
      gsap.timeline({ delay: 1.4 })
        .to(line, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut' })
        .to(head, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2.4)' }, '-=0.35');
      gsap.to(box.current, {
        opacity: 0, ease: 'none',
        scrollTrigger: { trigger: box.current, start: 'top top', end: 'bottom top', scrub: true },
      });
    });
    return () => mm.revert();
  }, { scope: box, dependencies: [w, h], revertOnUpdate: true });

  return (
    <div ref={box} aria-hidden="true" className={className}>
      {w > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block overflow-visible">
          <path className="ra-line" d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 0 6px hsl(var(--primary) / 0.55))' }} />
          <g className="ra-head" transform={`translate(${tx} ${ty}) rotate(${angle})`}>
            <path d="M 10 0 L -9 -9 L -4 0 L -9 9 Z" fill="hsl(var(--primary))" style={{ filter: 'drop-shadow(0 0 6px hsl(var(--primary) / 0.55))' }} />
          </g>
        </svg>
      )}
    </div>
  );
};
