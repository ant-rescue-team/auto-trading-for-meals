import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getCandles, CandleDto } from '../api/candleApi';

interface UseCandlesOptions {
    keepPrevious?: boolean;
    refetchIntervalMs?: number | false;
    staleTimeMs?: number;
}

export const useCandles = (
    symbolId: number,
    timeframe: string = '1D',
    options?: UseCandlesOptions,
) => {
    const keepPrevious = options?.keepPrevious ?? true;

    return useQuery<CandleDto[], Error>({
        queryKey: ['candles', symbolId, timeframe],
        queryFn: () => getCandles(symbolId, timeframe),
        placeholderData: keepPrevious ? keepPreviousData : undefined,
        staleTime: options?.staleTimeMs ?? 5 * 60 * 1000, // 5 minutes caching for historic data
        refetchInterval: options?.refetchIntervalMs ?? false,
        enabled: symbolId > 0,
    });
};
