'use client';

import {
  Landmark,
  BarChart3,
  Wallet,
  TrendingUp,
  TrendingDown,
  Target,
  Percent,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { StrategyDef } from '../types';
import { PROFIT, LOSS, UP_COLOR, DOWN_COLOR } from '../constants';
import { useAccountSummary } from '../hooks/useAccountSummary';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';
import { useQuery } from '@tanstack/react-query';
import { getBrokerAccountBalance } from '@/domains/broker/api/brokerApi';
import { useHoldings } from '@/domains/trading/hooks/useHoldings';
import type { TradingSession } from '@/domains/trading/api/tradingApi';

function fmt(raw: string | number): string {
  const n =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string'
        ? parseFloat(raw.replace(/,/g, ''))
        : NaN;
  if (isNaN(n)) return '-';
  return new Intl.NumberFormat('ko-KR').format(Math.round(n));
}

function Skeleton() {
  return <span className="inline-block h-4 w-20 animate-pulse rounded bg-zinc-200" />;
}

function toNumber(raw: string | number | null | undefined): number {
  if (raw == null) return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const parsed = parseFloat(raw.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

// ── 계좌 통계 바 ──────────────────────────────────────────────
function AccountStatsBar() {
  const { data, isLoading, isError } = useAccountSummary();
  const { data: holdings = [], isLoading: isHoldingsLoading, isSuccess: isHoldingsSuccess } = useHoldings();
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConn = useBrokerStore((s) => s.paperConnection);
  const liveConn = useBrokerStore((s) => s.liveConnection);
  const currentConnection = investmentMode === 'live' ? liveConn : paperConn;
  const isConnected = currentConnection.connectionStatus === 'connected';
  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';

  const {
    data: balanceData,
    isLoading: isBalanceLoading,
    isSuccess: isBalanceSuccess,
  } = useQuery({
    // 설정 모달과 동일 키 사용
    queryKey: ['broker', 'balance', tradingMode],
    queryFn: () => getBrokerAccountBalance(tradingMode),
    enabled: isConnected,
    refetchInterval: 15_000,
    staleTime: 10_000,
    retry: 2,
  });

  const todayRate = data ? parseFloat(data.todayPnlRate.replace(/,/g, '')) || 0 : 0;
  const isUp = todayRate >= 0;

  const avgWinRateValue = data ? parseFloat(data.winRate) || 0 : 0;
  const todayWinRateValue = data ? parseFloat(data.todayWinRate || '0') || 0 : 0;

  const balanceRaw =
    (isBalanceSuccess ? balanceData?.balance : undefined) ?? currentConnection.balance ?? null;
  const hasConnectionBalance =
    balanceRaw != null && balanceRaw !== '' && balanceRaw !== '-';
  const connectionDeposit = toNumber(balanceRaw);
  const summaryStockValue = toNumber(data?.stockValue);

  const depositValue = hasConnectionBalance ? connectionDeposit : 0;
  const stockValue = isHoldingsSuccess
    ? holdings.reduce((sum, item) => sum + toNumber(item.evaluationAmount), 0)
    : summaryStockValue;
  const totalAssetValue = depositValue + stockValue;

  if (!isConnected) {
    return (
      <div className="flex items-center gap-1.5 border-b border-zinc-100 bg-zinc-50 px-4 py-2.5 lg:px-5">
        <Landmark className="h-3.5 w-3.5 text-zinc-300" />
        <span className="text-xs text-zinc-400">
          증권사 계좌 연동 후 실계좌 데이터가 표시됩니다
        </span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 divide-x divide-zinc-100 border-b border-zinc-100 bg-zinc-50 sm:grid-cols-4 lg:grid-cols-4">
      {/* 예수금 */}
      <div className="flex items-center gap-2.5 px-4 py-3 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <Landmark className="h-3.5 w-3.5 text-zinc-400" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">예수금</p>
          <p className="font-mono text-sm font-semibold text-zinc-800">
            {isLoading && isBalanceLoading && !hasConnectionBalance ? (
              <Skeleton />
            ) : isError && !hasConnectionBalance ? (
              '-'
            ) : (
              hasConnectionBalance ? `${fmt(depositValue)}원` : '-'
            )}
          </p>
        </div>
      </div>

      {/* 나의 투자 */}
      <div className="flex items-center gap-2.5 px-4 py-3 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <BarChart3 className="h-3.5 w-3.5 text-zinc-400" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">나의 투자</p>
          <p className="font-mono text-sm font-semibold text-zinc-800">
            {isLoading && isHoldingsLoading ? (
              <Skeleton />
            ) : isError && !isHoldingsSuccess ? (
              '-'
            ) : (
              `${fmt(stockValue)}원`
            )}
          </p>
        </div>
      </div>

      {/* 총 자산 */}
      <div className="flex items-center gap-2.5 px-4 py-3 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-oatmeal-green)] shadow-sm ring-1 ring-[var(--color-oatmeal-brown)]/20">
          <Wallet className="h-3.5 w-3.5 text-[var(--color-oatmeal-brown)]" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">총 자산</p>
          <p className="font-mono text-sm font-bold text-[var(--color-oatmeal-brown)]">
            {isLoading && isBalanceLoading && isHoldingsLoading && !hasConnectionBalance ? (
              <Skeleton />
            ) : isError && !hasConnectionBalance && !isHoldingsSuccess ? (
              '-'
            ) : (
              `${fmt(totalAssetValue)}원`
            )}
          </p>
        </div>
      </div>

      {/* 평균 승률 */}
      <div className="flex items-center gap-2.5 px-4 py-3 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <Target className="h-3.5 w-3.5 text-zinc-900" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">평균 승률</p>
          <p
            className="font-mono text-sm font-semibold"
            style={{ color: avgWinRateValue >= 50 ? UP_COLOR : DOWN_COLOR }}
          >
            {isLoading ? <Skeleton /> : isError ? '-' : `${avgWinRateValue.toFixed(2)}%`}
          </p>
        </div>
      </div>

      {/* 오늘 손익 */}
      <div className="flex items-center gap-2.5 border-t border-zinc-100 px-4 py-3 sm:border-t-0 lg:px-5">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60"
          style={{ background: isUp ? `${UP_COLOR}12` : `${DOWN_COLOR}12` }}
        >
          {isUp ? (
            <TrendingUp className="h-3.5 w-3.5" style={{ color: UP_COLOR }} />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" style={{ color: DOWN_COLOR }} />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">당일 손익</p>
          {isLoading ? (
            <Skeleton />
          ) : isError ? (
            <p className="text-sm text-zinc-400">-</p>
          ) : (
            <div className="flex items-baseline gap-1">
              <p
                className="font-mono text-sm font-semibold"
                style={{ color: isUp ? UP_COLOR : DOWN_COLOR }}
              >
                {isUp ? '+' : '-'}
                {fmt(data!.todayPnl).replace(/-/g, '')}원
              </p>
              <span
                className="font-mono text-[10px]"
                style={{ color: isUp ? UP_COLOR : DOWN_COLOR }}
              >
                ({isUp ? '+' : '-'}
                {Math.abs(todayRate).toFixed(2)}%)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 누적 수익률 */}
      <div className="flex items-center gap-2.5 border-t border-zinc-100 px-4 py-3 sm:border-t-0 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <TrendingUp className="h-3.5 w-3.5 text-amber-500" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">누적 수익률</p>
          <div className="flex items-baseline gap-1">
            <p
              className="font-mono text-sm font-semibold"
              style={{
                color:
                  data && parseFloat(data.cumulativeReturn) >= 0
                    ? UP_COLOR
                    : data && parseFloat(data.cumulativeReturn) < 0
                      ? DOWN_COLOR
                      : 'inherit',
              }}
            >
              {isLoading ? (
                <Skeleton />
              ) : isError ? (
                '-'
              ) : (
                `${parseFloat(data!.cumulativeReturn) >= 0 ? '+' : ''}${parseFloat(data!.cumulativeReturn).toFixed(2)}%`
              )}
            </p>
          </div>
        </div>
      </div>

      {/* MDD */}
      <div className="flex items-center gap-2.5 border-t border-zinc-100 px-4 py-3 sm:border-t-0 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <TrendingDown className="h-3.5 w-3.5 text-blue-400" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">MDD</p>
          <p className="font-mono text-sm font-semibold" style={{ color: DOWN_COLOR }}>
            {isLoading ? <Skeleton /> : isError ? '-' : `-${parseFloat(data!.mdd).toFixed(2)}%`}
          </p>
        </div>
      </div>

      {/* 당일 승률 */}
      <div className="flex items-center gap-2.5 border-t border-zinc-100 px-4 py-3 sm:border-t-0 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <Percent className="h-3.5 w-3.5 text-zinc-900" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">당일 승률</p>
          <p
            className="font-mono text-sm font-semibold"
            style={{ color: todayWinRateValue >= 50 ? UP_COLOR : DOWN_COLOR }}
          >
            {isLoading ? <Skeleton /> : isError ? '-' : `${todayWinRateValue.toFixed(2)}%`}
          </p>
        </div>
      </div>
    </div>
  );
}

const MAX_STRATEGIES = 5;

// ── 메인 컴포넌트 ─────────────────────────────────────────────
interface StrategyOverviewProps {
  strategies: StrategyDef[];
  activeSessions?: TradingSession[];
}

export function StrategyOverview({ strategies, activeSessions }: StrategyOverviewProps) {
  const investmentMode = useBrokerStore((s) => s.investmentMode);

  const runningStrategies = strategies.filter((s) => {
    const session = activeSessions?.find(
      (sess) =>
        sess.strategyId === Number(s.id) &&
        sess.tradingMode === (investmentMode === 'live' ? 'LIVE' : 'PAPER'),
    );
    return session?.status === 'RUNNING';
  });

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      {/* 헤더 */}
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 lg:px-5">
        <div className="flex items-center gap-4">
          <h2 className="text-base font-bold text-zinc-900">
            {investmentMode === 'live' ? '실전투자' : '모의투자'} 전략 현황
          </h2>
          <div className="flex items-center gap-2 border-l border-zinc-200 pl-4">
            <span className="text-[11px] font-medium text-zinc-400">진행 중인 전략</span>
            <div className="flex flex-wrap gap-1.5">
              {runningStrategies.length > 0 ? (
                runningStrategies.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-md bg-[var(--color-oatmeal-green)]/40 px-2 py-0.5 text-[10px] font-bold text-[var(--color-oatmeal-brown)]"
                  >
                    {s.name}
                  </span>
                ))
              ) : (
                <span className="text-[10px] text-zinc-400 italic">없음</span>
              )}
            </div>
          </div>
        </div>
        <span className="hidden text-[11px] text-zinc-400 sm:block">30초마다 자동 갱신</span>
      </div>

      {/* 계좌 통계 바 */}
      <AccountStatsBar />
    </section>
  );
}
