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
    refetchInterval: 30_000,
    staleTime: 10_000,
    retry: 1,
    placeholderData: [],
  });
}
