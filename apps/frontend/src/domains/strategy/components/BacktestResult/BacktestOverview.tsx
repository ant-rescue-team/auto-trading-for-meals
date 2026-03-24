import React from 'react';
import { TrendingUp, TrendingDown, DollarSign, BarChart3, Layers, Loader2 } from 'lucide-react';
import { StrategyBacktestOverviewResult } from '@/domains/strategy/api/strategyBacktestApi';
import { formatCurrency, formatPercent } from './BacktestResultUtils';

type BacktestOverviewProps = {
  loading: boolean;
  error: string | null;
  data: StrategyBacktestOverviewResult | null;
};

export function BacktestOverview({ loading, error, data }: BacktestOverviewProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sm text-zinc-400">
        <Loader2 className="mb-3 animate-spin text-[var(--color-oatmeal-brown)]" size={32} />
        백테스트 개요를 분석하는 중입니다...
      </div>
    );
  }

  if (error) return <div className="py-10 text-center text-sm text-rose-300">{error}</div>;
  if (!data) return null;

  const { summary, stocks } = data;
  const isPositive = summary.totalReturn >= 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {/* Row 1 */}
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-500 uppercase">
            <TrendingUp size={14} className="text-[var(--color-oatmeal-brown)]" />일 수익 평균
          </div>
          <div
            className={`text-xl font-black ${summary.dailyAvgReturn >= 0 ? 'text-red-600' : 'text-blue-600'}`}
          >
            {formatPercent(summary.dailyAvgReturn)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-500 uppercase">
            <TrendingUp size={14} className="text-[var(--color-oatmeal-brown)]" />총 수익률
          </div>
          <div className={`text-xl font-black ${isPositive ? 'text-red-600' : 'text-blue-600'}`}>
            {formatPercent(summary.totalReturn)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-500 uppercase">
            <TrendingDown size={14} className="text-emerald-600" />
            MDD (최대 낙폭)
          </div>
          <div className="text-xl font-black text-emerald-600">{formatPercent(summary.mdd)}</div>
        </div>

        {/* Row 2 */}
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-500 uppercase">
            <DollarSign size={14} className="text-[var(--color-oatmeal-brown)]" />
            투자 원금
          </div>
          <div className="text-xl font-black text-zinc-900">
            {formatCurrency(summary.principal)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-500 uppercase">
            <DollarSign size={14} className="text-[var(--color-oatmeal-brown)]" />총 수익금
          </div>
          <div
            className={`text-xl font-black ${summary.profit >= 0 ? 'text-red-600' : 'text-blue-600'}`}
          >
            {formatCurrency(summary.profit)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-500 uppercase">
            <BarChart3 size={14} className="text-[var(--color-oatmeal-brown)]" />
            최종 자산
          </div>
          <div className="text-xl font-black text-zinc-900">
            {formatCurrency(summary.totalAsset)}
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-zinc-900">
          <Layers size={16} className="text-[var(--color-oatmeal-brown)]" />
          백테스트 포함 종목 ({stocks.length})
        </div>
        <div className="flex flex-wrap gap-2">
          {stocks.map((stock) => (
            <div
              key={stock.code}
              className="flex items-center gap-2 rounded-2xl border border-zinc-200 bg-slate-50 px-5 py-2.5 shadow-sm"
            >
              <span className="text-sm font-semibold text-zinc-700">{stock.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
