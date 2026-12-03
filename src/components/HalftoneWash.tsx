import { useEffect, useRef } from 'react';

// The home page's halftone look without a photo: dots that swell toward the top-right corner and thin out
// across the page, with a slow swell drifting through them. The cursor nudges nearby dots aside. It is a
// background only (aria-hidden, no pointer events), draws a frame only while something is moving, pauses while the
// tab is hidden, and is one still frame for people who ask for reduced motion.
const SPACING = 13;

export const HalftoneWash = ({ className }: { className?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    let light = root.classList.contains('light');
    let dirty = true;
    const mo = new MutationObserver(() => { light = root.classList.contains('light'); dirty = true; });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });

    const gap = window.innerWidth < 640 ? SPACING + 3 : SPACING;
    const mouse = { x: -9999, y: -9999, active: false };
    let w = 0, h = 0, cols = 0, rows = 0, dpr = 1;
    let ox = new Float32Array(0), oy = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0);
    let raf = 0, hidden = document.hidden;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / gap) + 1;
      rows = Math.ceil(h / gap) + 1;
      const n = cols * rows;
      ox = new Float32Array(n); oy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n);
      dirty = true;
    };

    const draw = (time: number) => {
      const t = reduce ? 0 : time / 1000;
      ctx.clearRect(0, 0, w, h);
      const path = new Path2D();
      let moving = false;
      const maxR = gap * 0.5;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          const bx = i * gap, by = j * gap;
          if (!reduce) {
            let fx = -ox[k] * 0.07, fy = -oy[k] * 0.07;
            if (mouse.active) {
              const dx = bx + ox[k] - mouse.x, dy = by + oy[k] - mouse.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < 100 * 100) {
                const d = Math.sqrt(d2) || 1;
                const f = (1 - d / 100) * 2.2;
                fx += (dx / d) * f; fy += (dy / d) * f;
              }
            }
            vx[k] = (vx[k] + fx) * 0.85; vy[k] = (vy[k] + fy) * 0.85;
            ox[k] += vx[k]; oy[k] += vy[k];
            if (Math.abs(vx[k]) + Math.abs(vy[k]) > 0.02 || Math.abs(ox[k]) + Math.abs(oy[k]) > 0.05) moving = true;
          }
          // Strength: biggest dots in the top-right corner, falling away with distance, plus a slow diagonal swell.
          const nx = bx / Math.max(w, 1), ny = by / Math.max(h, 1);
          const d = Math.hypot((1 - nx) * 1.1, ny * 1.25);
          const base = Math.max(0, 1 - d / 1.2);
          const swell = 0.5 + 0.5 * Math.sin((nx + ny) * 5 - t * 0.5);
          const tone = base * (0.55 + 0.45 * swell);
          const lift = Math.min(1, Math.hypot(ox[k], oy[k]) / 10);
          const r = tone * maxR + lift * 0.9 * (0.3 + tone);
          if (r < 0.35) continue;
          const x = bx + ox[k], y = by + oy[k];
          path.moveTo(x + r, y);
          path.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      ctx.fillStyle = light ? 'rgb(30,40,35)' : 'rgb(160,170,164)';
      ctx.fill(path);
      // The swell drifts slowly, so a frame is only needed every so often unless the cursor is stirring things up.
      dirty = moving || mouse.active;
    };

    let last = 0;
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (hidden) return;
      // Idle: redraw about 8 times a second so the swell drifts; while the cursor is moving things, every frame.
      const interval = mouse.active || dirty ? 0 : 120;
      if (time - last < interval) return;
      last = time;
      draw(time);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      mouse.active = mouse.y > -60 && mouse.y < r.height + 60;
    };
    const onLeave = () => { mouse.active = false; };
    const onVis = () => { hidden = document.hidden; dirty = true; };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (reduce) draw(0);
    else raf = requestAnimationFrame(loop);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); mo.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
};
