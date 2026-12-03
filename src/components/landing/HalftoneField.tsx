import { useEffect, useRef } from 'react';
import { gsap, MOTION_OK } from '@/lib/motion';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import photo from '@/assets/nyse.jpg';

gsap.registerPlugin(ScrollTrigger);

interface Props {
  className?: string;
  /** Distance between dots in CSS pixels (a little larger on phones). */
  spacing?: number;
}

const PALETTE = {
  dark: { base: [150, 158, 153], accent: [140, 225, 175], alpha: 0.92 },
  light: { base: [24, 32, 28], accent: [34, 140, 86], alpha: 0.9 },
};

// A photo drawn as a halftone: every dot's size follows the brightness (dark theme) or the darkness
// (light theme) of the picture at that spot. The cursor pushes dots aside and swells them, the picture builds
// up from the bottom when the page loads,
// and the dots scatter upward as the hero scrolls away. Decorative only (aria-hidden); it pauses when off
// screen and draws one finished still frame for people who ask for reduced motion.
export const HalftoneField = ({ className, spacing = 9 }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    let light = root.classList.contains('light');
    const mo = new MutationObserver(() => { light = root.classList.contains('light'); });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });

    const gap = window.innerWidth < 640 ? spacing + 3 : spacing;
    const state = { build: reduce ? 1 : 0, scatter: 0 };
    const mouse = { x: -9999, y: -9999, active: false };
    let w = 0, h = 0, cols = 0, rows = 0, dpr = 1;
    let lum = new Float32Array(0);
    let ox = new Float32Array(0), oy = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0);
    let rnd = new Float32Array(0);
    let raf = 0, visible = true, loaded = false, disposed = false;

    const img = new Image();

    // Sample the photo into one brightness value per dot, "cover"-fitted and pinned to the bottom edge.
    const sample = () => {
      if (!loaded || cols < 2) return;
      const off = document.createElement('canvas');
      off.width = cols; off.height = rows;
      const o = off.getContext('2d', { willReadFrequently: true });
      if (!o) return;
      const cw = cols * gap, ch = rows * gap;
      // Fitted to the width and pinned to the bottom edge, so the building sits low and the space above stays clear.
      const s = cw / img.naturalWidth;
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      const dx = (cw - dw) / 2, dy = ch - dh;
      o.fillStyle = '#000';
      o.fillRect(0, 0, cols, rows);
      o.drawImage(img, dx / gap, dy / gap, dw / gap, dh / gap);
      const px = o.getImageData(0, 0, cols, rows).data;
      for (let k = 0; k < cols * rows; k++) {
        lum[k] = (0.2126 * px[k * 4] + 0.7152 * px[k * 4 + 1] + 0.0722 * px[k * 4 + 2]) / 255;
      }
      // Rows above the photo hold no picture at all, so they are skipped (-1) in both themes.
      const topRow = Math.max(0, Math.floor(dy / gap));
      for (let j = 0; j < topRow; j++) for (let i = 0; i < cols; i++) lum[j * cols + i] = -1;
    };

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
      lum = new Float32Array(n);
      ox = new Float32Array(n); oy = new Float32Array(n); vx = new Float32Array(n); vy = new Float32Array(n);
      rnd = new Float32Array(n);
      for (let k = 0; k < n; k++) rnd[k] = Math.random();
      sample();
    };

    const draw = (time = 0) => {
      ctx.clearRect(0, 0, w, h);
      if (!loaded) return;
      const pal = light ? PALETTE.light : PALETTE.dark;
      const maxR = gap * 0.62;
      const basePath = new Path2D();
      const glowPath = new Path2D();
      // Every few seconds a narrow band of light sweeps diagonally across the picture, swelling and tinting the dots it passes.
      const cycle = (time / 1000) % 9;
      const front = reduce || cycle > 4 ? -9 : -0.25 + (cycle / 4) * 1.7;
      for (let j = 0; j < rows; j++) {
        // The picture builds from the bottom row upward.
        const rise = Math.min(1, Math.max(0, state.build * 1.9 - (1 - j / rows) * 0.9));
        if (rise <= 0) continue;
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          const l = lum[k];
          if (l < 0) continue;
          const bx = i * gap, by = j * gap;
          if (!reduce) {
            let fx = -ox[k] * 0.07, fy = -oy[k] * 0.07;
            if (mouse.active) {
              const dx = bx + ox[k] - mouse.x, dy = by + oy[k] - mouse.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < 120 * 120) {
                const d = Math.sqrt(d2) || 1;
                const f = (1 - d / 120) * 2.6;
                fx += (dx / d) * f; fy += (dy / d) * f;
              }
            }
            vx[k] = (vx[k] + fx) * 0.85; vy[k] = (vy[k] + fy) * 0.85;
            ox[k] += vx[k]; oy[k] += vy[k];
          }
          // Tone curve: light theme draws the shadows, dark theme draws the highlights.
          let tone = light ? 1 - l : l;
          tone = Math.min(1, Math.max(0, (tone - 0.12) * 1.45));
          // The overcast sky is the brightest part of the photo; in the dark theme it would become one solid block of
          // big dots, so very bright cells fade out instead of growing.
          if (!light && l > 0.8) tone *= Math.max(0, (0.9 - l) / 0.1);
          const lift = Math.min(1, Math.hypot(ox[k], oy[k]) / 12);
          const u = bx / Math.max(w, 1) + (1 - by / Math.max(h, 1)) * 0.35;
          const glow = Math.exp(-((u - front) * (u - front)) / (2 * 0.045 * 0.045));
          let r = tone * maxR * rise + lift * 1.1 * tone + glow * 2.4 * (0.25 + tone) * rise;
          if (state.scatter > 0) r *= 1 - state.scatter * 0.85;
          if (r < 0.3) continue;
          let x = bx + ox[k], y = by + oy[k];
          if (state.scatter > 0) {
            // Each dot lifts off by its own amount, so the picture breaks up instead of sliding as one block.
            y -= state.scatter * (50 + rnd[k] * 260);
            x += (rnd[(k * 7) % rnd.length] - 0.5) * state.scatter * 70;
          }
          const path = glow > 0.3 ? glowPath : basePath;
          path.moveTo(x + r, y);
          path.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      ctx.globalAlpha = pal.alpha;
      ctx.fillStyle = `rgb(${pal.base[0]},${pal.base[1]},${pal.base[2]})`;
      ctx.fill(basePath);
      ctx.fillStyle = `rgb(${pal.accent[0]},${pal.accent[1]},${pal.accent[2]})`;
      ctx.fill(glowPath);
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      if (visible && !disposed) draw(time);
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      mouse.active = mouse.y > -80 && mouse.y < r.height + 80;
    };
    const onLeave = () => { mouse.active = false; };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
    io.observe(canvas);

    let mm: gsap.MatchMedia | undefined;
    img.onload = () => {
      loaded = true;
      sample();
      if (reduce) { draw(); return; }
      raf = requestAnimationFrame(loop);
      mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.to(state, { build: 1, duration: 2.6, ease: 'power2.out', delay: 0.15 });
        const trigger = canvas.closest('section') ?? canvas;
        gsap.to(state, {
          scatter: 1, ease: 'none',
          scrollTrigger: { trigger, start: 'top top', end: 'bottom top', scrub: 0.6 },
        });
      });
    };
    img.src = photo;

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      mm?.revert();
      ro.disconnect(); io.disconnect(); mo.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [spacing]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
};
