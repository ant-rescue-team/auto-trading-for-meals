import apiClient from "@/lib/apiClient";

interface ApiResponse<T> {
    success: boolean;
    data: T;
    error?: {
        code: string;
        message: string;
    };
}

export interface CandleDto {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

export const getCandles = async (symbolId: number, timeframe: string = "1D"): Promise<CandleDto[]> => {
    const { data } = await apiClient.get<ApiResponse<CandleDto[]>>(
        `/api/market-data/symbols/${symbolId}/candles`,
        { params: { timeframe } },
    );

    if (!data?.success || !data?.data) {
        return [];
    }

    return data.data;
};
