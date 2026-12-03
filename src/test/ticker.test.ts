import { describe, expect, it } from 'vitest';
import { pickTickerItems, shouldShowTicker } from '@/lib/ticker';
import { SP500_TOP50 } from '@/lib/sp500Top50';

const s = (symbol: string, price: number, changePercent = 0) => ({ symbol, price, changePercent });

describe('pickTickerItems', () => {
  it('puts the index funds first, then the largest companies in list order', () => {
    const items = pickTickerItems([s(SP500_TOP50[1], 10), s('QQQ', 500), s(SP500_TOP50[0], 20), s('SPY', 600)]);
    expect(items.map(i => i.symbol)).toEqual(['SPY', 'QQQ', SP500_TOP50[0], SP500_TOP50[1]]);
  });
  it('skips symbols with no usable price and ignores symbols outside the list', () => {
    const items = pickTickerItems([s('SPY', 0), s('QQQ', NaN), s('DIA', 400, 1.2), s('ZZZZ', 5)]);
    expect(items.map(i => i.symbol)).toEqual(['DIA']);
  });
  it('treats a missing change as flat and honours the cap', () => {
    const many = [...SP500_TOP50.slice(0, 10).map(x => s(x, 10)), s('SPY', 1, NaN)];
    const items = pickTickerItems(many, 3);
    expect(items).toHaveLength(3);
    expect(items[0]).toEqual({ symbol: 'SPY', price: 1, changePercent: 0 });
  });
});

describe('shouldShowTicker', () => {
  it('shows only while the regular session is open', () => {
    expect(shouldShowTicker('open')).toBe(true);
    for (const st of ['pre', 'post', 'closed'] as const) expect(shouldShowTicker(st)).toBe(false);
  });
  it('can be forced on for a preview', () => {
    expect(shouldShowTicker('closed', true)).toBe(true);
  });
});
