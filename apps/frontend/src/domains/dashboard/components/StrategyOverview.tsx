'use client';

import {
  ChevronRight,
  Landmark,
  BarChart3,
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  FlaskConical,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { StrategyDef } from '../types';
import { STATUS_CONFIG, PROFIT, LOSS } from '../constants';
import { useAccountSummary } from '../hooks/useAccountSummary';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';
import type { TradingSession } from '@/domains/trading/api/tradingApi';

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

function fmt(raw: string): string {
  const n = parseFloat(raw.replace(/,/g, ''));
  if (isNaN(n)) return '-';
  return new Intl.NumberFormat('ko-KR').format(Math.round(n));
}

function Skeleton() {
  return <span className="inline-block h-4 w-20 animate-pulse rounded bg-zinc-200" />;
}

// ── 계좌 통계 바 ──────────────────────────────────────────────
function AccountStatsBar() {
  const { data, isLoading, isError } = useAccountSummary();
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConn = useBrokerStore((s) => s.paperConnection);
  const liveConn = useBrokerStore((s) => s.liveConnection);
  const isConnected =
    (investmentMode === 'live' ? liveConn : paperConn).connectionStatus === 'connected';

  const todayRate = data ? parseFloat(data.todayPnlRate.replace(/,/g, '')) || 0 : 0;
  const isUp = todayRate >= 0;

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
    <div className="grid grid-cols-2 divide-x divide-zinc-100 border-b border-zinc-100 bg-zinc-50 sm:grid-cols-4">
      {/* 예수금 */}
      <div className="flex items-center gap-2.5 px-4 py-3 lg:px-5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60">
          <Landmark className="h-3.5 w-3.5 text-zinc-400" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">예수금</p>
          <p className="font-mono text-sm font-semibold text-zinc-800">
            {isLoading ? <Skeleton /> : isError ? '-' : `₩${fmt(data!.deposit)}`}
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
            {isLoading ? <Skeleton /> : isError ? '-' : `₩${fmt(data!.stockValue)}`}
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
            {isLoading ? <Skeleton /> : isError ? '-' : `₩${fmt(data!.totalAsset)}`}
          </p>
        </div>
      </div>

      {/* 오늘 손익 */}
      <div className="flex items-center gap-2.5 px-4 py-3 lg:px-5">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-zinc-200/60"
          style={{ background: isUp ? `${PROFIT}12` : `${LOSS}12` }}
        >
          {isUp ? (
            <TrendingUp className="h-3.5 w-3.5" style={{ color: PROFIT }} />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" style={{ color: LOSS }} />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-zinc-400">오늘 손익</p>
          {isLoading ? (
            <Skeleton />
          ) : isError ? (
            <p className="text-sm text-zinc-400">-</p>
          ) : (
            <div className="flex items-baseline gap-1">
              <p
                className="font-mono text-sm font-semibold"
                style={{ color: isUp ? PROFIT : LOSS }}
              >
                {isUp ? '+' : ''}₩{fmt(data!.todayPnl)}
              </p>
              <span className="font-mono text-[10px]" style={{ color: isUp ? PROFIT : LOSS }}>
                ({isUp ? '+' : ''}
                {todayRate.toFixed(2)}%)
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const MAX_STRATEGIES = 5;

// ── 메인 컴포넌트 ─────────────────────────────────────────────
interface StrategyOverviewProps {
  strategies: StrategyDef[];
  activeStrategyId: string;
  onSelect: (id: string) => void;
  activeSessions?: TradingSession[];
}

export function StrategyOverview({
  strategies,
  activeStrategyId,
  onSelect,
  activeSessions,
}: StrategyOverviewProps) {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const router = useRouter();
  const canAddMore = strategies.length < MAX_STRATEGIES;

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      {/* 헤더 */}
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 lg:px-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-zinc-900">전체 전략 현황</h2>
          <span
            className={cn(
              'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
              investmentMode === 'live'
                ? 'border-[#dc2626]/20 bg-[#dc2626]/10 text-[#dc2626]'
                : 'border-sky-500/20 bg-sky-500/10 text-sky-600',
            )}
          >
            {investmentMode === 'live' ? '실전투자' : '모의투자'}
          </span>
        </div>
        <span className="hidden text-[11px] text-zinc-400 sm:block">30초마다 자동 갱신</span>
      </div>

      {/* 계좌 통계 바 */}
      <AccountStatsBar />

      {/* 전략 카드 목록 */}
      <div className="p-4 lg:p-5">
        {strategies.length === 0 ? (
          /* 전략 없음 — 빈 상태 */
          <div className="flex flex-col items-center gap-4 py-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100">
              <FlaskConical className="h-7 w-7 text-zinc-400" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-zinc-700">아직 전략이 없습니다</p>
              <p className="mt-1 text-xs text-zinc-400">
                전략을 추가하면 자동매매를 시작할 수 있습니다
              </p>
            </div>
            <button
              onClick={() => router.push('/strategy')}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--color-oatmeal-brown)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#6b5f42]"
            >
              <Plus className="h-4 w-4" />
              전략 추가하기
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-5">
            {strategies.map((s) => {
              const Icon = s.icon;
              const isActive = s.id === activeStrategyId;

              const paperSession = activeSessions?.find(
                (session) => session.strategyId === Number(s.id) && session.tradingMode === 'PAPER',
              );
              const liveSession = activeSessions?.find(
                (session) => session.strategyId === Number(s.id) && session.tradingMode === 'LIVE',
              );

              const isPaperRunning = paperSession?.status === 'RUNNING';
              const isLiveRunning = liveSession?.status === 'RUNNING';

              return (
                <button
                  key={s.id}
                  onClick={() => onSelect(s.id)}
                  className={cn(
                    'group flex flex-col gap-2.5 rounded-xl border p-4 text-left transition-all',
                    isActive
                      ? 'border-[var(--color-oatmeal-brown)]/40 bg-[var(--color-oatmeal-green)]/30 shadow-sm'
                      : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Icon
                        className={cn(
                          'h-5 w-5 shrink-0 transition-transform group-hover:scale-110',
                          s.color,
                        )}
                      />
                      {isPaperRunning && (
                        <span className="shrink-0 rounded-full border border-sky-500/20 bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-sky-600">
                          모의투자 진행중
                        </span>
                      )}
                      {isLiveRunning && (
                        <span className="shrink-0 rounded-full border border-[#dc2626]/20 bg-[#dc2626]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#dc2626]">
                          실전투자 진행중
                        </span>
                      )}
                    </div>
                    {isActive && (
                      <ChevronRight className="h-3 w-3 text-[var(--color-oatmeal-brown)]" />
                    )}
                  </div>
                  <p className="truncate text-sm font-semibold text-zinc-800">{s.name}</p>
                  <div className="flex items-center justify-between gap-1 border-t border-zinc-100 pt-1.5">
                    <span className="font-mono text-xs text-zinc-500">₩{s.kpis.totalAsset}</span>
                    <span
                      className="font-mono text-sm font-semibold"
                      style={{ color: s.kpis.returnPositive ? PROFIT : LOSS }}
                    >
                      {s.kpis.totalReturn}
                    </span>
                  </div>
                </button>
              );
            })}

            {/* 전략 추가 버튼 (5개 미만일 때만 표시) */}
            {canAddMore && (
              <button
                onClick={() => router.push('/strategy')}
                className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 p-4 text-zinc-400 transition-all hover:border-[var(--color-oatmeal-brown)]/50 hover:bg-[var(--color-oatmeal-green)]/20 hover:text-[var(--color-oatmeal-brown)]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-current transition-colors">
                  <Plus className="h-4 w-4" />
                </div>
                <span className="text-[11px] font-medium">전략 추가</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
