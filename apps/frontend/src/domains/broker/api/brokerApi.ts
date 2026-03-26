import apiClient from '@/lib/apiClient';

interface BrokerKeyRegisterPayload {
  appKey: string;
  appSecret: string;
  accountNumber: string;
  tradingMode: 'PAPER' | 'LIVE';
}

export interface BrokerKeyStatusResponse {
  isConnected: boolean;
  lastConnected: string | null;
  accountNumber: string | null;
  tokenStatus: string;
  tokenExpiresAt: string | null;
  marketOpen: boolean;
  marketStatus: string;
}

/** API 키 검증 + 등록 */
export const registerBrokerKeys = async (payload: BrokerKeyRegisterPayload) => {
  const response = await apiClient.post('/api/broker/keys', payload);
  return response.data;
};

/** 연동 상태 조회 */
export const getBrokerKeyStatus = async (tradingMode: 'PAPER' | 'LIVE') => {
  const response = await apiClient.get<{ data: BrokerKeyStatusResponse }>(
    '/api/broker/keys/status',
    { params: { tradingMode } },
  );
  return response.data.data;
};

/** 계좌 예수금 조회 */
export const getBrokerAccountBalance = async (tradingMode: 'PAPER' | 'LIVE') => {
  const response = await apiClient.get<{ data: { balance: string } }>(
    '/api/broker/account/balance',
    { params: { tradingMode } },
  );
  return response.data.data;
};

export interface AccountSummary {
  deposit: string; // 예수금
  stockValue: string; // 나의 투자 (주식 평가금액)
  totalAsset: string; // 총 자산
  todayPnl: string; // 오늘 손익
  todayPnlRate: string; // 오늘 수익률 %
  cumulativeReturn: string; // 누적 수익률 %
  mdd: string; // 최대 낙폭 %
  winRate: string; // 평균 승률 %
  todayWinRate: string; // 당일 승률 %
  tradingMode: string; // PAPER | LIVE
}

/** 대시보드용 계좌 요약 (예수금 / 나의 투자 / 총 자산 / 오늘 손익) */
export const getAccountSummary = async (tradingMode: 'PAPER' | 'LIVE') => {
  const response = await apiClient.get<{ data: AccountSummary }>('/api/broker/account/summary', {
    params: { tradingMode },
  });
  return response.data.data;
};

/** API 키 연동 해제 */
export const disconnectBrokerKey = async (tradingMode: 'PAPER' | 'LIVE') => {
  const response = await apiClient.delete('/api/broker/keys', {
    params: { tradingMode },
  });
  return response.data;
};

// ── 보유종목 / 거래내역 ────────────────────────────────────────

export interface BrokerHolding {
  symbolCode: string; // 종목코드
  symbolName: string; // 종목명
  holdingQty: number; // 보유수량
  avgBuyPrice: number; // 매입평균가격
  currentPrice: number; // 현재가
  pnlRate: number; // 평가손익율 (%)
  evaluationAmount: number; // 평가금액 (원)
}

export interface BrokerTrade {
  orderDate: string; // 주문일자 (YYYY-MM-DD)
  orderTime: string; // 주문시각 (HH:MM:SS)
  symbolCode: string; // 종목코드
  symbolName: string; // 종목명
  side: 'BUY' | 'SELL';
  quantity: number; // 체결수량
  price: number; // 체결평균가 (원)
  amount: number; // 체결금액
  pnlRate: number | null; // 손익율 % (매도 시)
}

/** 보유 종목 조회 (KIS inquire-balance output1) */
export const getBrokerHoldings = async (tradingMode: 'PAPER' | 'LIVE') => {
  const response = await apiClient.get<{ data: BrokerHolding[] }>('/api/broker/holdings', {
    params: { tradingMode },
  });
  return response.data.data;
};

/** 최근 거래내역 조회 (KIS inquire-daily-ccld) */
export const getBrokerTrades = async (
  tradingMode: 'PAPER' | 'LIVE',
  fromDate?: string, // YYYY-MM-DD
) => {
  const response = await apiClient.get<{ data: BrokerTrade[] }>('/api/broker/trades', {
    params: { tradingMode, ...(fromDate ? { fromDate } : {}) },
  });
  return response.data.data;
};
