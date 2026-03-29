import apiClient from '@/lib/apiClient';
import { BacktestRunParams } from '@/domains/strategy/contracts/strategyContract';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export type StrategyBacktestRequestPayload = BacktestRunParams;

export type StrategyBacktestRequestResult = {
  requestId: string;
  strategyId: number;
  status: string;
  reused?: boolean;
  requestedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  elapsedMs: number | null;
};

export type StrategyBacktestOverviewResult = {
  status?: string;
  requestedAt: string | null;
  finishedAt: string | null;
  summary: {
    dailyAvgReturn: number;
    totalReturn: number;
    cagr: number;
    mdd: number;
    winRate: number;
    principal: number;
    profit: number;
    totalAsset: number;
  };
  stocks: Array<{
    symbolId: number | null;
    code: string;
    name: string;
  }>;
};

export type StrategyBacktestReturnsResult = {
  returns: Array<{
    date: string;
    asset: number;
    rt: number;
    periodRt: number;
    kospi: number | null;
    kosdaq: number | null;
  }>;
};

export type StrategyBacktestEventsResult = {
  events: Array<{
    eventDate: string;
    eventType: string;
    triggerCode: string | null;
    triggerName: string | null;
    cash: number;
    totalAsset: number;
    positions: Array<{
      symbolId: number;
      code: string;
      name: string;
      quantity: number;
      avgBuyPrice: number;
      closePrice: number;
      marketValue: number;
      weight: number;
    }>;
  }>;
};

export type StrategyBacktestProgressResult = {
  backtestId: string;
  status: string;
  message: string;
  startDate: string | null;
  endDate: string | null;
  currentDate: string | null;
  processedTradingDays: number;
  totalTradingDays: number;
  progressPercent: number;
  updatedAt: string | null;
};

export type StrategyLatestBacktestSummary = {
  strategyId: number;
  backtestId: string;
  requestedAt: string | null;
  finishedAt: string | null;
  cagr: number | null;
  mdd: number | null;
  winRate: number | null;
};

export type StrategyBacktestHistoryItem = {
  strategyId: number;
  backtestId: string;
  status: string;
  requestedAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  elapsedMs: number | null;
  startDate: string | null;
  endDate: string | null;
  capital: number;
  feeRate: number;
  slippageRate: number;
  rebalanceCycle: string;
  maxHoldings: number;
  cagr: number | null;
  mdd: number | null;
  winRate: number | null;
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

export const interruptStrategyBacktest = async (backtestId: string): Promise<void> => {
  await apiClient.post<ApiResponse<null>>(
    `/api/strategies/backtests/${encodeURIComponent(backtestId)}/cancel`,
  );
};

export const cancelStrategyBacktest = async (backtestId: string): Promise<void> => {
  await apiClient.post<ApiResponse<null>>(
    `/api/strategies/backtests/${encodeURIComponent(backtestId)}/cancel`,
  );
};

export const deleteStrategyBacktest = async (backtestId: string): Promise<void> => {
  await apiClient.delete<ApiResponse<null>>(
    `/api/strategies/backtests/${encodeURIComponent(backtestId)}`,
  );
};

export const fetchStrategyBacktestOverview = async (
  backtestId: string,
): Promise<StrategyBacktestOverviewResult> => {
  const response = await apiClient.get<ApiResponse<StrategyBacktestOverviewResult>>(
    `/api/strategies/backtests/${backtestId}/overview`,
  );
  return response.data.data;
};

export const fetchStrategyBacktestReturns = async (
  backtestId: string,
): Promise<StrategyBacktestReturnsResult> => {
  const response = await apiClient.get<ApiResponse<StrategyBacktestReturnsResult>>(
    `/api/strategies/backtests/${backtestId}/returns`,
  );
  return response.data.data;
};

export const fetchStrategyBacktestEvents = async (
  backtestId: string,
): Promise<StrategyBacktestEventsResult> => {
  const response = await apiClient.get<ApiResponse<StrategyBacktestEventsResult>>(
    `/api/strategies/backtests/${backtestId}/events`,
  );
  return response.data.data;
};

export const fetchLatestStrategyBacktestSummaries = async (
  strategyIds: number[],
): Promise<StrategyLatestBacktestSummary[]> => {
  if (strategyIds.length === 0) {
    return [];
  }
  const response = await apiClient.get<ApiResponse<StrategyLatestBacktestSummary[]>>(
    '/api/strategies/backtests/latest-summaries',
    {
      params: { strategyIds: strategyIds.join(',') },
    },
  );
  return response.data.data;
};

export const fetchStrategyBacktestHistory = async (
  strategyId: number,
  limit = 20,
): Promise<StrategyBacktestHistoryItem[]> => {
  const response = await apiClient.get<ApiResponse<StrategyBacktestHistoryItem[]>>(
    '/api/strategies/backtests/history',
    {
      params: {
        strategyId,
        limit,
      },
    },
  );
  return response.data.data ?? [];
};

export const getStrategyBacktestProgressSseUrl = (backtestId: string): string => {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
  return `${baseUrl}/api/strategies/backtests/${encodeURIComponent(backtestId)}/progress/stream`;
};

export const getStrategyBacktestGlobalProgressSseUrl = (accessToken?: string | null): string => {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
  const url = new URL(`${baseUrl}/api/strategies/backtests/progress/stream`);
  if (accessToken && accessToken.trim()) {
    url.searchParams.set('accessToken', accessToken.trim());
  }
  return url.toString();
};
