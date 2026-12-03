import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { TICKER_FUNDS } from '@/lib/ticker';
import { SP500_TOP50 } from '@/lib/sp500Top50';

const SYMBOLS = [...TICKER_FUNDS, ...SP500_TOP50];

// Only the three columns the ticker shows, for only the symbols it can show (about 54 rows), instead of
// downloading the whole tracked universe on every page just to draw a strip of prices.
export const useTickerQuotes = () =>
  useQuery({
    queryKey: ['ticker-quotes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('stock_cache').select('symbol, price, change_percent').in('symbol', SYMBOLS);
      if (error) throw error;
      return (data ?? []).map(r => ({ symbol: r.symbol as string, price: Number(r.price), changePercent: Number(r.change_percent) }));
    },
    refetchInterval: 5 * 60 * 1000,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });
