import apiClient from '@/lib/apiClient';
import { BatchBacktestParams } from '@/domains/strategy/contracts/strategyContract';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export type StrategyBacktestRequestPayload = BatchBacktestParams & {
  strategyClientId: string;
};

export type StrategyBacktestRequestResult = {
  requestId: string;
  strategyClientId: string;
  status: string;
  requestedAt: string;
};

export const requestStrategyBacktest = async (
  payload: StrategyBacktestRequestPayload,
): Promise<StrategyBacktestRequestResult> => {
  const response = await apiClient.post<ApiResponse<StrategyBacktestRequestResult>>(
    '/api/strategies/backtests/requests',
    payload,
  );
  return response.data.data;
};
