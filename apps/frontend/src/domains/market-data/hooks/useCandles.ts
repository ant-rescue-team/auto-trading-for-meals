import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getCandles, CandleDto } from '../api/candleApi';

export const useCandles = (symbolId: number, timeframe: string = '1D') => {
    return useQuery<CandleDto[], Error>({
        queryKey: ['candles', symbolId, timeframe],
        queryFn: () => getCandles(symbolId, timeframe),
        placeholderData: keepPreviousData,
        staleTime: 5 * 60 * 1000, // 5 minutes caching for historic data
        enabled: symbolId > 0,
    });
};
