'use client';

import { useQuery } from '@tanstack/react-query';
import { getAccountSummary } from '@/domains/broker/api/brokerApi';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

/** 30초마다 자동 갱신 */
const REFETCH_INTERVAL = 30_000;

export function useAccountSummary() {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';

  const paperConnection = useBrokerStore((s) => s.paperConnection);
  const liveConnection = useBrokerStore((s) => s.liveConnection);
  const currentConnection = investmentMode === 'live' ? liveConnection : paperConnection;
  const isConnected = currentConnection.connectionStatus === 'connected';

  return useQuery({
    queryKey: ['accountSummary', tradingMode],
    queryFn: () => getAccountSummary(tradingMode),
    enabled: isConnected,
    refetchInterval: REFETCH_INTERVAL,
    staleTime: REFETCH_INTERVAL,
    // 연결 끊기거나 에러 시 재시도 1회만
    retry: 1,
  });
}
