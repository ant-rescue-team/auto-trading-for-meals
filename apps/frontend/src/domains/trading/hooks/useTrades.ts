'use client';

import { useQuery } from '@tanstack/react-query';
import { getBrokerTrades, BrokerTrade } from '@/domains/broker/api/brokerApi';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

/**
 * 최근 거래내역 조회 훅
 * KIS inquire-daily-ccld → GET /api/broker/trades
 *
 * - 증권사 연동(connected) 상태일 때만 호출
 * - 30초마다 자동 갱신
 */
export function useTrades() {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConn = useBrokerStore((s) => s.paperConnection);
  const liveConn = useBrokerStore((s) => s.liveConnection);
  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';
  const isConnected =
    (investmentMode === 'live' ? liveConn : paperConn).connectionStatus === 'connected';

  return useQuery<BrokerTrade[]>({
    queryKey: ['broker', 'trades', tradingMode],
    queryFn: () => getBrokerTrades(tradingMode),
    enabled: isConnected,
    refetchInterval: 30_000,
    staleTime: 10_000,
    retry: 1,
    placeholderData: [],
  });
}
