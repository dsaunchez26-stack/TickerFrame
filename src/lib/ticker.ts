import { SP500_TOP50 } from '@/lib/sp500Top50';
import type { MarketStatus } from '@/lib/marketHours';

export interface TickerItem { symbol: string; price: number; changePercent: number }

// The four index funds first, then the 50 largest companies, in that order. Anything the site has no
// usable price for is skipped rather than shown as $0.
export const TICKER_FUNDS = ['SPY', 'QQQ', 'DIA', 'IWM'];

export function pickTickerItems(
  stocks: ReadonlyArray<{ symbol: string; price: number; changePercent: number }>,
  max = 40,
): TickerItem[] {
  const bySymbol = new Map(stocks.map(s => [s.symbol, s]));
  const seen = new Set<string>();
  const out: TickerItem[] = [];
  for (const symbol of [...TICKER_FUNDS, ...SP500_TOP50]) {
    if (out.length >= max) break;
    const s = bySymbol.get(symbol);
    if (!s || seen.has(symbol) || !Number.isFinite(s.price) || s.price <= 0) continue;
    seen.add(symbol);
    out.push({ symbol, price: s.price, changePercent: Number.isFinite(s.changePercent) ? s.changePercent : 0 });
  }
  return out;
}

// The strip's label follows the market session. Only the regular session gets the pulsing "live" dot.
export const tickerLabel = (status: MarketStatus): { long: string; short: string; live: boolean } => {
  switch (status) {
    case 'open': return { long: 'Market open', short: 'Open', live: true };
    case 'pre': return { long: 'Pre-market', short: 'Pre', live: false };
    case 'post': return { long: 'After hours', short: 'After', live: false };
    default: return { long: 'Market closed', short: 'Closed', live: false };
  }
};

// How fast the tape drifts, in pixels per second. Slow enough to read a price as it passes, not to chase it.
export const TICKER_SPEED = 24;
