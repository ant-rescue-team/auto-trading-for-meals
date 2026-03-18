import apiClient from '@/lib/apiClient';

interface BrokerKeyRegisterPayload {
  appKey: string;
  appSecret: string;
  accountNumber: string;
  tradingMode: 'PAPER' | 'LIVE';
}

interface BrokerKeyStatusResponse {
  isConnected: boolean;
  lastConnected: string | null;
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
