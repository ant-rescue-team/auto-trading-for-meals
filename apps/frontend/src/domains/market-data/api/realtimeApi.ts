import apiClient from "@/lib/apiClient";

export interface RealtimePriceDto {
  symbol: string;
  businessDate: string;
  tradeTime: string;
  currentPrice: string;
  changeRate: string;
  changeAmount: string;
  changeSign: string;
  accumulatedVolume: string;
  accumulatedTradeValue: string;
  updatedAt: string;
}

export interface RealtimeSseEnvelope {
  type: string;
  code: string;
  data: RealtimePriceDto | null;
  message: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
  };
}

export const getRealtimePriceSnapshot = async (
  code: string,
): Promise<RealtimePriceDto | null> => {
  const { data } = await apiClient.get<ApiResponse<RealtimePriceDto>>(
    "/api/market-data/realtime/price",
    {
      params: { code },
    },
  );

  if (!data?.success) {
    return null;
  }

  return data.data ?? null;
};

export const getRealtimeSseUrl = (code: string): string => {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
  const params = new URLSearchParams({ code });
  return `${baseUrl}/api/market-data/realtime/sse?${params.toString()}`;
};
