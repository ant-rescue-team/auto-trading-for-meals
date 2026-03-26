'use client';

import { Landmark, TrendingUp, TrendingDown, Wallet, BarChart3 } from 'lucide-react';
import { useAccountSummary } from '../hooks/useAccountSummary';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';
import { PROFIT, LOSS } from '../constants';

function formatKRW(raw: string): string {
  const n = parseFloat(raw.replace(/,/g, ''));
  if (isNaN(n)) return '-';
  return new Intl.NumberFormat('ko-KR').format(Math.round(n));
}

function parseRate(raw: string): number {
  return parseFloat(raw.replace(/,/g, '')) || 0;
}

function SummarySkeleton() {
  return <div className="h-5 w-24 animate-pulse rounded bg-zinc-200" />;
}

interface SummaryCardProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  highlight?: boolean;
}

function SummaryCard({ icon, label, value, sub, highlight }: SummaryCardProps) {
  return (
    <div
      className={`flex flex-1 flex-col gap-1.5 rounded-xl border px-4 py-3.5 ${
        highlight
          ? 'border-[var(--color-oatmeal-brown)]/20 bg-[var(--color-oatmeal-green)]/30'
          : 'border-zinc-200 bg-white'
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
        {icon}
        {label}
      </div>
      <div className="font-mono text-lg font-bold text-zinc-900">{value}</div>
      {sub && <div className="text-xs text-zinc-400">{sub}</div>}
    </div>
  );
}

export function AccountSummarySection() {
  const { data, isLoading, isError } = useAccountSummary();
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConnection = useBrokerStore((s) => s.paperConnection);
  const liveConnection = useBrokerStore((s) => s.liveConnection);
  const currentConnection = investmentMode === 'live' ? liveConnection : paperConnection;
  const isConnected = currentConnection.connectionStatus === 'connected';

  const modeBadge = (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        investmentMode === 'live'
          ? 'border-[#dc2626]/20 bg-[#dc2626]/10 text-[#dc2626]'
          : 'border-sky-500/20 bg-sky-500/10 text-sky-600'
      }`}
    >
      {investmentMode === 'live' ? '실전투자' : '모의투자'}
    </span>
  );

  const todayPnlRate = data ? parseRate(data.todayPnlRate) : 0;
  const isPositive = todayPnlRate >= 0;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 lg:px-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-zinc-900">내 계좌 현황</h2>
          {modeBadge}
        </div>
        {isConnected && <span className="text-[11px] text-zinc-400">30초마다 자동 갱신</span>}
      </div>

      <div className="p-4 lg:p-5">
        {!isConnected ? (
          <div className="flex items-center gap-2 py-2 text-sm text-zinc-400">
            <Landmark className="h-4 w-4" />
            증권사 계좌 연동 후 실계좌 데이터가 표시됩니다
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {/* 예수금 */}
            <SummaryCard
              icon={<Landmark className="h-3.5 w-3.5" />}
              label="예수금"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  <span className="text-sm text-zinc-400">조회 실패</span>
                ) : (
                  `${formatKRW(data!.deposit)}원`
                )
              }
              sub="주문 가능 현금"
            />

            {/* 나의 투자 */}
            <SummaryCard
              icon={<BarChart3 className="h-3.5 w-3.5" />}
              label="나의 투자"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  <span className="text-sm text-zinc-400">조회 실패</span>
                ) : (
                  `${formatKRW(data!.stockValue)}원`
                )
              }
              sub="주식 평가금액"
            />

            {/* 총 자산 */}
            <SummaryCard
              icon={<Wallet className="h-3.5 w-3.5 text-[var(--color-oatmeal-brown)]" />}
              label="총 자산"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  <span className="text-sm text-zinc-400">조회 실패</span>
                ) : (
                  `${formatKRW(data!.totalAsset)}원`
                )
              }
              sub="예수금 + 주식 평가"
              highlight
            />

            {/* 당일 손익 */}
            <SummaryCard
              icon={
                isPositive ? (
                  <TrendingUp className="h-3.5 w-3.5" style={{ color: PROFIT }} />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" style={{ color: LOSS }} />
                )
              }
              label="당일 손익"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  <span className="text-sm text-zinc-400">조회 실패</span>
                ) : (
                  <span style={{ color: isPositive ? PROFIT : LOSS }}>
                    {isPositive ? '+' : ''}
                    {formatKRW(data!.todayPnl)}원
                  </span>
                )
              }
              sub={
                isLoading || isError || !data ? undefined : (
                  <span style={{ color: isPositive ? PROFIT : LOSS }}>
                    {isPositive ? '+' : ''}
                    {todayPnlRate.toFixed(2)}%
                  </span>
                )
              }
            />

            {/* 누적 수익률 */}
            <SummaryCard
              icon={<TrendingUp className="h-3.5 w-3.5 text-amber-500" />}
              label="누적 수익률"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  '-'
                ) : (
                  `${parseFloat(data!.cumulativeReturn.replace(/,/g, '')).toFixed(2)}%`
                )
              }
              sub="전체 기간 수익률"
            />

            {/* 최대 낙폭 (MDD) */}
            <SummaryCard
              icon={<TrendingDown className="h-3.5 w-3.5 text-rose-400" />}
              label="최대 낙폭 (MDD)"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  '-'
                ) : (
                  `${parseFloat(data!.mdd.replace(/,/g, '')).toFixed(2)}%`
                )
              }
              sub="고점 대비 최대 하락"
            />

            {/* 승률 */}
            <SummaryCard
              icon={<BarChart3 className="h-3.5 w-3.5 text-emerald-500" />}
              label="승률"
              value={
                isLoading ? (
                  <SummarySkeleton />
                ) : isError ? (
                  '-'
                ) : (
                  `${parseFloat(data!.winRate.replace(/,/g, '')).toFixed(1)}%`
                )
              }
              sub="익절 거래 비중"
            />
          </div>
        )}
      </div>
    </section>
  );
}
