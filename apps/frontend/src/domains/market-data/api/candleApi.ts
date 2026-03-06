import apiClient from "@/lib/apiClient";

export interface CandleDto {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

export const getCandles = async (symbolId: number, timeframe: string = "1D"): Promise<CandleDto[]> => {
    const { data } = await apiClient.get<CandleDto[]>(
        `/api/market-data/symbols/${symbolId}/candles`,
        { params: { timeframe } },
    );
    return data;
};
