import apiClient from '@/lib/apiClient';

// ── Types ──────────────────────────────────────────────────────

export interface TradingSession {
  sessionId: number;
  strategyId: number;
  tradingMode: TradingMode;
  status: 'RUNNING' | 'PAUSED' | 'STOPPED';
  startedAt: string;
  stoppedAt: string | null;
}

export type TradingMode = 'PAPER' | 'LIVE';
export type StopType = 'MARKET' | 'KEEP';

export interface TradingOrderActivity {
  orderId: number;
  sessionId: number;
  strategyId: number;
  tradingMode: TradingMode;
  symbolId?: number | null;
  symbolCode: string;
  symbolName: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  filledQuantity: number;
  avgFillPrice: number | null;
  orderType: string;
  dispatchMode: string;
  priority: number;
  status: 'PENDING' | 'QUEUED' | 'SENT' | 'FILLED' | 'FAILED' | 'CANCELED';
  retryCount: number;
  maxRetry: number;
  scheduledAt: string | null;
  requestedAt: string;
  queuedAt: string | null;
  sentAt: string | null;
  filledAt: string | null;
  failedAt: string | null;
  nextRetryAt: string | null;
  brokerOrderNo: string | null;
  lastErrorCode: string | null;
  failReason: string | null;
}

export interface TradingExecutionActivity {
  executionId: number;
  sessionId: number;
  strategyId: number;
  tradingMode: TradingMode;
  symbolCode: string;
  symbolName: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  amount: number;
  pnlRate: number | null;
  orderNo: string | null;
  executedAt: string;
}

export interface TradingAuditLog {
  auditLogId: number;
  userId: number;
  sessionId: number | null;
  strategyId: number | null;
  tradingMode: TradingMode;
  action: 'START' | 'STOP' | 'SWITCH_STRATEGY' | 'SWITCH_TRADING_MODE' | 'PAUSE' | 'RESUME';
  detail: string | null;
  createdAt: string;
}

export interface TradingActivity {
  orders: TradingOrderActivity[];
  executions: TradingExecutionActivity[];
}

// ── API calls ──────────────────────────────────────────────────

/** 자동매매 시작 */
export const startTrading = async (strategyId: number, tradingMode: TradingMode) => {
  const response = await apiClient.post<{ data: TradingSession }>('/api/trading/start', {
    strategyId,
    tradingMode,
  });
  return response.data.data;
};

/** 일시정지 */
export const pauseTrading = async (tradingMode: TradingMode) => {
  const response = await apiClient.post<{ data: TradingSession }>('/api/trading/pause', { tradingMode });
  return response.data.data;
};

/** 재개 */
export const resumeTrading = async (tradingMode: TradingMode) => {
  const response = await apiClient.post<{ data: TradingSession }>('/api/trading/resume', { tradingMode });
  return response.data.data;
};

/** 중단 */
export const stopTrading = async (stopType: StopType, tradingMode: TradingMode) => {
  const response = await apiClient.post<{ data: TradingSession }>('/api/trading/stop', { stopType, tradingMode });
  return response.data.data;
};

/** 현재 활성 세션 목록 조회 */
export const getActiveSessions = async () => {
  const response = await apiClient.get<{ data: TradingSession[] }>('/api/trading/sessions');
  return response.data.data;
};

export const getTradingActivity = async (tradingMode: TradingMode, limit = 50) => {
  const response = await apiClient.get<{ data: TradingActivity }>('/api/trading/activity', {
    params: { tradingMode, limit },
  });
  return response.data.data;
};

export const retryTradingOrderNow = async (orderId: number) => {
  const response = await apiClient.post<{ data: number }>(`/api/trading/orders/${orderId}/retry`);
  return response.data.data;
};

export const executeScheduledTradingOrderNow = async (orderId: number) => {
  const response = await apiClient.post<{ data: number }>(`/api/trading/orders/${orderId}/execute-now`);
  return response.data.data;
};

export const executeScheduledTradingOrdersNowBatch = async (tradingMode: TradingMode) => {
  const response = await apiClient.post<{ data: number }>(
    '/api/trading/orders/execute-now/batch',
    null,
    { params: { tradingMode } },
  );
  return response.data.data;
};

export const getTradingAuditLogs = async (tradingMode: TradingMode, limit = 100) => {
  const response = await apiClient.get<{ data: TradingAuditLog[] }>('/api/trading/audit', {
    params: { tradingMode, limit },
  });
  return response.data.data;
};
