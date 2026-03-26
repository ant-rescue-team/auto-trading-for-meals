'use client';

import { useQuery } from '@tanstack/react-query';
import { getBrokerHoldings, BrokerHolding } from '@/domains/broker/api/brokerApi';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

/**
 * 보유 종목 조회 훅
 * KIS inquire-balance output1 → GET /api/broker/holdings
 *
 * - 증권사 연동(connected) 상태일 때만 호출
 * - 30초마다 자동 갱신 (시세 반영)
 */
export function useHoldings() {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConn = useBrokerStore((s) => s.paperConnection);
  const liveConn = useBrokerStore((s) => s.liveConnection);
  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';
  const isConnected =
    (investmentMode === 'live' ? liveConn : paperConn).connectionStatus === 'connected';

  return useQuery<BrokerHolding[]>({
    queryKey: ['broker', 'holdings', tradingMode],
    queryFn: () => getBrokerHoldings(tradingMode),
    enabled: isConnected,
    refetchInterval: 15_000, // 자동매매 페이지와 동일한 15초 주기로 단축
    staleTime: 10_000,
    gcTime: 5 * 60_000, // 캐시를 5분간 유지하여 에러 시 이전 데이터 보존
    retry: 3, // API 제한 에러 대비 3회 재시도
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000), // 지수 백오프 (1s → 2s → 4s)
    placeholderData: (prevData) => prevData, // 에러 발생 시(API 제한 등) 이전 데이터를 유지하여 깜빡임 방지
  });
}
