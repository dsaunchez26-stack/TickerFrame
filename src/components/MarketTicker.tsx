import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useTickerQuotes } from '@/hooks/useTickerQuotes';
import { useStockDetail } from '@/context/StockDetailContext';
import { gsap, useGSAP, MOTION_OK, prefersReducedMotion } from '@/lib/motion';
import { pickTickerItems, tickerLabel, TICKER_SPEED, type TickerItem } from '@/lib/ticker';
import type { MarketStatus } from '@/lib/marketHours';
import { isDemoMode } from '@/demo/flag';

const fmtPrice = (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const Cell = memo(({ item, onOpen, decorative }: { item: TickerItem; onOpen: (s: string) => void; decorative: boolean }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const prev = useRef(item.price);
  // When a price moves, wash the cell green or red and fade it out.
  useEffect(() => {
    const el = ref.current;
    const before = prev.current;
    prev.current = item.price;
    if (!el || before === item.price || prefersReducedMotion()) return;
    el.style.setProperty('--tick', item.price > before ? 'var(--signal-buy)' : 'var(--signal-sell)');
    gsap.fromTo(el, { '--flash': 1 }, { '--flash': 0, duration: 1.4, ease: 'power2.out', overwrite: true });
  }, [item.price]);

  const up = item.changePercent > 0;
  const down = item.changePercent < 0;
  return (
    <button
      ref={ref}
      type="button"
      className="mt-cell"
      onClick={() => onOpen(item.symbol)}
      tabIndex={decorative ? -1 : 0}
      aria-hidden={decorative || undefined}
      aria-label={`${item.symbol} ${fmtPrice(item.price)}, ${item.changePercent.toFixed(2)} percent today`}
    >
      <span className="font-semibold text-foreground">{item.symbol}</span>
      <span className="text-muted-foreground">{fmtPrice(item.price)}</span>
      <span className={up ? 'text-signal-buy' : down ? 'text-signal-sell' : 'text-faint'}>
        {up ? '▲' : down ? '▼' : '–'} {Math.abs(item.changePercent).toFixed(2)}%
      </span>
    </button>
  );
});
Cell.displayName = 'TickerCell';

// Development only: ?tickersim nudges prices every few seconds so the flash can be previewed.
const useSimulated = (items: TickerItem[]) => {
  const enabled = import.meta.env.DEV && new URLSearchParams(window.location.search).has('tickersim');
  const [tick, setTick] = useState(0);
  const walk = useRef(new Map<string, number>());
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      for (const i of items) walk.current.set(i.symbol, (walk.current.get(i.symbol) ?? 1) * (1 + (Math.random() - 0.5) * 0.004));
      setTick(t => t + 1);
    }, 2500);
    return () => clearInterval(id);
  }, [enabled, items]);
  return useMemo(
    () => (enabled ? items.map(i => ({ ...i, price: Math.round(i.price * (walk.current.get(i.symbol) ?? 1) * 100) / 100 })) : items),
    // tick is the re-computation trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, items, tick],
  );
};

// A slow scrolling tape of the index funds and the largest companies, on every page. The label follows the market session.
// `onOpen` overrides what a click does (the stock popup only exists inside the app).
export function MarketTicker({ status, onOpen, className = '' }: { status: MarketStatus; onOpen?: (symbol: string) => void; className?: string }) {
  const { data } = useTickerQuotes();
  const { open: openStock } = useStockDetail();
  const open = onOpen ?? openStock;
  const label = tickerLabel(status);
  const base = useMemo(() => pickTickerItems(data ?? []), [data]);
  const items = useSimulated(base);
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track || base.length < 3) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      // Slide the bar open when the market opens, then loop the tape: the second copy of the list
      // lines up exactly where the first started, so moving the track half its width never jumps.
      gsap.from(root, { height: 0, opacity: 0, duration: 0.5, ease: 'power2.out', clearProps: 'height,opacity' });
      // Duration comes from the real width, so the speed is the same on every screen and with any number of items.
      const loop = gsap.to(track, { xPercent: -50, ease: 'none', duration: Math.max(20, track.scrollWidth / 2 / TICKER_SPEED), repeat: -1 });
      const slow = () => gsap.to(loop, { timeScale: 0, duration: 0.5, overwrite: true });
      const resume = () => gsap.to(loop, { timeScale: 1, duration: 0.7, overwrite: true });
      root.addEventListener('pointerenter', slow);
      root.addEventListener('pointerleave', resume);
      root.addEventListener('focusin', slow);
      root.addEventListener('focusout', resume);
      return () => {
        root.removeEventListener('pointerenter', slow);
        root.removeEventListener('pointerleave', resume);
        root.removeEventListener('focusin', slow);
        root.removeEventListener('focusout', resume);
      };
    });
  }, { scope: rootRef, dependencies: [base.length] });

  if (base.length < 3) return null;
  return (
    <div ref={rootRef} className={`mt-ticker ${className}`} role="region" aria-label="Market ticker">
      <div className="mt-label" title="Prices refresh every few minutes and may be delayed.">
        <span className={label.live ? 'mt-live' : 'mt-idle'} aria-hidden="true" />
        <span className={`hidden sm:inline ${label.live ? '' : 'text-muted-foreground'}`}>{label.long}</span>
        <span className={`sm:hidden ${label.live ? '' : 'text-muted-foreground'}`}>{label.short}</span>
        {/* The demo's prices are a saved snapshot, so say so rather than imply they are moving with the market. */}
        {isDemoMode() && (
          <span className="mt-note">
            <span className="hidden sm:inline">· demo prices</span>
            <span className="sm:hidden">· demo</span>
          </span>
        )}
      </div>
      <div className="mt-viewport">
        <div ref={trackRef} className="mt-track">
          {[false, true].map(decorative => (
            <div key={String(decorative)} className="mt-list">
              {items.map(item => <Cell key={item.symbol} item={item} onOpen={open} decorative={decorative} />)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
