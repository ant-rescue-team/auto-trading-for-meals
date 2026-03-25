import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart3,
  Layers,
  Loader2,
  Info,
} from 'lucide-react';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { StrategyBacktestOverviewResult } from '@/domains/strategy/api/strategyBacktestApi';
import { formatCurrency, formatPercent } from './BacktestResultUtils';
import { BacktestStockInsightModal } from './BacktestStockInsightModal';

type BacktestOverviewProps = {
  loading: boolean;
  error: string | null;
  data: StrategyBacktestOverviewResult | null;
  backtestId: string;
  strategyLabel?: string | null;
};

type MetricCardProps = {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueColorClass: string;
  tooltipText: string;
  isHero?: boolean;
  trend?: {
    value: string;
    isPositive: boolean;
  };
};

function MetricCard({
  icon,
  label,
  value,
  valueColorClass,
  tooltipText,
  isHero = false,
  trend,
}: MetricCardProps) {
  return (
    <div
      className={`group relative rounded-2xl border bg-white px-5 py-4 shadow-sm transition-all duration-300 hover:shadow-md ${
        isHero
          ? 'border-red-100 bg-gradient-to-br from-white to-red-50/10 ring-1 ring-red-50/50'
          : 'border-zinc-200'
      }`}
    >
      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[12px] font-bold tracking-tight text-zinc-400 uppercase">
          {icon}
          {label}
        </div>
        <InfoTooltip content={tooltipText} theme="light" size={13} />
      </div>
      <div className="flex items-baseline gap-1.5">
        <div
          className={`${isHero ? 'text-2xl' : 'text-xl'} font-black tracking-tight ${valueColorClass}`}
        >
          {value}
        </div>
        {trend && (
          <span
            className={`text-[11px] leading-none font-bold ${trend.isPositive ? 'text-red-500' : 'text-blue-500'} opacity-80`}
          >
            {trend.isPositive ? '▲' : '▼'} {trend.value}
          </span>
        )}
      </div>
    </div>
  );
}

export function BacktestOverview({
  loading,
  error,
  data,
  backtestId,
  strategyLabel,
}: BacktestOverviewProps) {
  const [selectedStock, setSelectedStock] = React.useState<
    StrategyBacktestOverviewResult['stocks'][number] | null
  >(null);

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

  const summary = data.summary;
  if (!summary) {
    return (
      <div className="py-10 text-center text-sm text-zinc-500">
        표시할 백테스트 요약 데이터가 없습니다.
      </div>
    );
  }

  const stocks = Array.isArray(data.stocks) ? data.stocks : [];
  const isPositive = summary.totalReturn >= 0;
  const isFailed = data.status === 'FAILED';

  return (
    <div className="space-y-6">
      {isFailed && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          백테스트가 정상 완료되지 않았습니다. 해당 기간의 시장 데이터 부족 가능성이 있습니다.
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Row 1: Performance Metrics */}
        <MetricCard
          icon={
            <TrendingUp
              size={14}
              className={summary.dailyAvgReturn >= 0 ? 'text-red-300' : 'text-blue-300'}
            />
          }
          label="일 수익 평균"
          value={formatPercent(summary.dailyAvgReturn)}
          valueColorClass={summary.dailyAvgReturn >= 0 ? 'text-red-400' : 'text-blue-400'}
          tooltipText="백테스트 기간 동안의 일일 수익률 단순 평균입니다."
        />
        <MetricCard
          icon={<TrendingUp size={14} className={isPositive ? 'text-red-500' : 'text-blue-500'} />}
          label="총 수익률"
          value={formatPercent(summary.totalReturn)}
          valueColorClass={isPositive ? 'text-red-600' : 'text-blue-600'}
          tooltipText="전체 백테스트 기간 동안의 누적 수익률입니다."
          isHero={true}
        />
        <MetricCard
          icon={<TrendingUp size={14} className="text-orange-400" />}
          label="CAGR (연성장률)"
          value={formatPercent(summary.cagr)}
          valueColorClass={summary.cagr >= 0 ? 'text-orange-500' : 'text-blue-400'}
          tooltipText="기하평균을 이용한 연간 복리 성장률입니다."
        />
        <MetricCard
          icon={<TrendingDown size={14} className="text-blue-400" />}
          label="MDD (최대 낙폭)"
          value={formatPercent(summary.mdd)}
          valueColorClass="text-blue-500"
          tooltipText="전고점 대비 최대 하락 폭을 의미하며 리스크 측정의 핵심 지표입니다."
        />

        {/* Row 2: Financial & Statistics */}
        <MetricCard
          icon={<DollarSign size={14} className="text-zinc-300" />}
          label="투자 원금"
          value={formatCurrency(summary.principal)}
          valueColorClass="text-zinc-900"
          tooltipText="백테스트 시작 시 투입한 초기 자본금입니다."
        />
        <MetricCard
          icon={
            <TrendingUp
              size={14}
              className={summary.profit >= 0 ? 'text-red-400' : 'text-blue-400'}
            />
          }
          label="총 수익금"
          value={formatCurrency(summary.profit)}
          valueColorClass={summary.profit >= 0 ? 'text-red-700' : 'text-blue-700'}
          tooltipText="최종 자산에서 투자 원금을 차감한 순수익 금액입니다."
        />
        <MetricCard
          icon={<BarChart3 size={14} className="text-zinc-300" />}
          label="최종 자산"
          value={formatCurrency(summary.totalAsset)}
          valueColorClass="text-zinc-900"
          tooltipText="백테스트 종료 시점의 현금 및 주식 평가액 합계입니다."
        />
        <MetricCard
          icon={<BarChart3 size={14} className="text-zinc-300" />}
          label="승률 (Win Rate)"
          value={formatPercent(summary.winRate || 0)}
          valueColorClass="text-zinc-900"
          tooltipText="전체 매매 건수 중 이익을 보고 종료된 매매의 비율입니다."
        />
      </div>

      <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-zinc-900">
          <Layers size={16} className="text-[var(--color-oatmeal-brown)]" />
          백테스트 포함 종목 ({stocks.length}) · 종목 클릭 시 상세 모달 보기
        </div>
        <div className="flex flex-wrap gap-2">
          {stocks.map((stock) => (
            <button
              key={stock.code}
              type="button"
              onClick={() => setSelectedStock(stock)}
              className="cursor-pointer rounded-2xl border border-zinc-200 bg-slate-50 px-5 py-2.5 text-left shadow-sm transition-colors hover:border-[var(--color-oatmeal-brown)]/40 hover:bg-[var(--color-strategy-surface)]"
            >
              <span className="text-sm font-semibold text-zinc-700">{stock.name}</span>
            </button>
          ))}
        </div>
      </div>

      <BacktestStockInsightModal
        stock={selectedStock}
        backtestId={backtestId}
        strategyLabel={strategyLabel}
        onClose={() => setSelectedStock(null)}
      />
    </div>
  );
}
