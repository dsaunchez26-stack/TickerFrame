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

// The tape only runs during the regular session (9:30 to 4:00 ET, 1:00 on early-close days);
// pre-market, after-hours, weekends and holidays show nothing. `forced` is a development preview switch.
export const shouldShowTicker = (status: MarketStatus, forced = false) => forced || status === 'open';
