import apiClient from '@/lib/apiClient';

// ── Types ──────────────────────────────────────────────────────

export interface TradingSession {
  sessionId: number;
  strategyId: number;
  tradingMode: 'PAPER' | 'LIVE';
  status: 'RUNNING' | 'PAUSED' | 'STOPPED';
  startedAt: string;
  stoppedAt: string | null;
}

export type StopType = 'MARKET' | 'SEQUENTIAL';

// ── API calls ──────────────────────────────────────────────────

/** 자동매매 시작 */
export const startTrading = async (strategyId: number, tradingMode: 'PAPER' | 'LIVE') => {
  const response = await apiClient.post<{ data: TradingSession }>('/api/trading/start', {
    strategyId,
    tradingMode,
  });
  return response.data.data;
};

/** 일시정지 */
export const pauseTrading = async (strategyId: number) => {
  const response = await apiClient.post<{ data: TradingSession }>(
    `/api/trading/${strategyId}/pause`,
  );
  return response.data.data;
};

/** 재개 */
export const resumeTrading = async (strategyId: number) => {
  const response = await apiClient.post<{ data: TradingSession }>(
    `/api/trading/${strategyId}/resume`,
  );
  return response.data.data;
};

/** 중단 */
export const stopTrading = async (strategyId: number, stopType: StopType) => {
  const response = await apiClient.post<{ data: TradingSession }>(
    `/api/trading/${strategyId}/stop`,
    { stopType },
  );
  return response.data.data;
};

/** 현재 활성 세션 목록 조회 */
export const getActiveSessions = async () => {
  const response = await apiClient.get<{ data: TradingSession[] }>('/api/trading/sessions');
  return response.data.data;
};
