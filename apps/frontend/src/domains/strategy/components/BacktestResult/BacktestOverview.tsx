import React from 'react';
import {
  Loader2,
  Zap,
  Award,
  CircleArrowRight,
  TrendingUp,
  TrendingDown,
  DollarSign,
} from 'lucide-react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import InfoTooltip from '@/components/ui/InfoTooltip';
import {
  StrategyBacktestOverviewResult,
  StrategyBacktestReturnsResult,
  StrategyBacktestEventsResult,
} from '@/domains/strategy/api/strategyBacktestApi';
import { formatCurrency, formatPercent } from './BacktestResultUtils';
import { BacktestStockInsightModal } from './BacktestStockInsightModal';

type BacktestOverviewProps = {
  loading: boolean;
  error: string | null;
  data: StrategyBacktestOverviewResult | null;
  returnsData?: StrategyBacktestReturnsResult | null;
  eventsData?: StrategyBacktestEventsResult | null;
  backtestId: string;
  strategyLabel?: string | null;
};

function HeroCard({
  icon,
  label,
  value,
  description,
  variant = 'red',
  valueClassName = '',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  description: string;
  variant: 'red' | 'white';
  valueClassName?: string;
}) {
  const bgStyles = {
    red: 'border-red-100 bg-red-50/30',
    white: 'border-zinc-200 bg-white shadow-inner',
  };
  const labelStyles = {
    red: 'text-red-700',
    white: 'text-zinc-600',
  };
  const iconStyles = {
    red: 'bg-red-100 text-red-600',
    white: 'bg-zinc-100 text-zinc-500',
  };

  return (
    <div
      className={`flex flex-1 items-center justify-between rounded-2xl border ${bgStyles[variant]} h-[120px] p-6 shadow-sm transition-all duration-300 hover:shadow-md`}
    >
      <div className="flex flex-1 flex-col gap-1.5 pr-4">
        <div className={`text-[12px] font-bold tracking-tight ${labelStyles[variant]}`}>
          {label}
        </div>
        <div
          className={`text-2xl font-extrabold tracking-tight ${valueClassName || 'text-zinc-900'}`}
        >
          {value}
        </div>
        <div className="text-[11px] leading-tight font-medium text-zinc-500">{description}</div>
      </div>
      <div className={`shrink-0 rounded-2xl p-3 ${iconStyles[variant]} self-start`}>
        {React.cloneElement(icon as React.ReactElement<{ size?: number }>, { size: 24 })}
      </div>
    </div>
  );
}

function DetailCard({
  icon,
  label,
  value,
  subLabel,
  tooltip,
  valueClassName = 'text-zinc-900',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subLabel?: string;
  tooltip?: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-zinc-100 bg-white p-4 shadow-sm transition-all duration-300 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-500">
          <div className="rounded-lg bg-zinc-50 p-1 text-zinc-400">{icon}</div>
          {label}
        </div>
        {tooltip && <InfoTooltip content={tooltip} theme="light" size={12} />}
      </div>
      <div className="flex flex-col gap-0.5">
        <div className={`text-lg font-extrabold tracking-tight ${valueClassName}`}>{value}</div>
        {subLabel && <div className="text-[10px] font-medium text-zinc-600">{subLabel}</div>}
      </div>
    </div>
  );
}

export function BacktestOverview({
  loading,
  error,
  data,
  returnsData,
  eventsData,
  backtestId,
  strategyLabel,
}: BacktestOverviewProps) {
  const [selectedStock, setSelectedStock] = React.useState<
    StrategyBacktestOverviewResult['stocks'][number] | null
  >(null);

  const metrics = React.useMemo(() => {
    if (!data || !data.summary) {
      return {
        strategyReturn: 0,
        marketReturn: 0,
        marketLabel: 'KOSPI',
        totalTrades: 0,
        winCount: 0,
        yearsSinceStart: 0,
        monthlyAvgTrades: 0,
        isSummaryLoaded: false,
      };
    }

    const { summary } = data;
    const start = new Date(data.requestedAt || new Date());
    const end = new Date(data.finishedAt || new Date());
    const diffMs = end.getTime() - start.getTime();
    const years = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24 * 365)));

    const returnsArr = returnsData?.returns || [];
    const marketRet = [...returnsArr].reverse().find((r) => r.kospi != null)?.kospi || 0;

    const tradeEvents =
      eventsData?.events.filter((e) =>
        ['BUY', 'SELL', 'REBALANCE', 'EXIT_TARGET', 'EXIT_STOP', 'EXIT_TREND'].includes(
          e.eventType,
        ),
      ) || [];

    const totalTrades = tradeEvents.length;
    const winRate = summary.winRate || 0;
    const winCount = Math.round((totalTrades * winRate) / 100);

    return {
      strategyReturn: summary.totalReturn,
      marketReturn: marketRet,
      marketLabel: 'KOSPI',
      totalTrades,
      winCount,
      yearsSinceStart: years,
      monthlyAvgTrades: totalTrades / (years * 12),
      isSummaryLoaded: true,
    };
  }, [data, returnsData, eventsData]);

  const topStocks = React.useMemo(() => {
    if (!eventsData?.events || !data?.stocks?.length) return [];

    const stocks = data.stocks;
    const symbolStats = new Map<
      string,
      {
        totalCost: number;
        totalProceeds: number;
        lastMarketValue: number;
        name: string;
      }
    >();

    stocks.forEach((s) =>
      symbolStats.set(s.code, {
        totalCost: 0,
        totalProceeds: 0,
        lastMarketValue: 0,
        name: s.name,
      }),
    );

    let prevQuantityMap = new Map<string, number>();

    eventsData.events.forEach((event) => {
      const currentQuantityMap = new Map<string, number>();

      event.positions.forEach((pos) => {
        currentQuantityMap.set(pos.code, pos.quantity);
        const stats = symbolStats.get(pos.code);
        if (!stats) return;

        stats.lastMarketValue = pos.marketValue;

        const prevQ = prevQuantityMap.get(pos.code) || 0;
        const qChange = pos.quantity - prevQ;

        if (qChange > 0) {
          stats.totalCost +=
            qChange * (pos.avgBuyPrice || (pos.quantity > 0 ? pos.marketValue / pos.quantity : 0));
        } else if (qChange < 0) {
          const sellPrice =
            pos.quantity > 0 ? pos.marketValue / pos.quantity : pos.avgBuyPrice || 0;
          stats.totalProceeds += Math.abs(qChange) * sellPrice;
        }
      });

      prevQuantityMap.forEach((prevQ, code) => {
        if (!currentQuantityMap.has(code) && prevQ > 0) {
          const stats = symbolStats.get(code);
          if (stats) {
            stats.totalProceeds += prevQ * (stats.lastMarketValue / prevQ || 0);
            stats.lastMarketValue = 0;
          }
        }
      });

      prevQuantityMap = currentQuantityMap;
    });

    return Array.from(symbolStats.entries())
      .map(([code, stats]) => {
        const stockProfit = stats.totalProceeds + stats.lastMarketValue - stats.totalCost;
        const stockReturn = stats.totalCost > 0 ? (stockProfit / stats.totalCost) * 100 : 0;
        return {
          code,
          name: stats.name,
          profit: stockProfit,
          returnRate: stockReturn,
        };
      })
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 3);
  }, [eventsData, data]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-sm text-zinc-400">
        <Loader2 className="mb-3 animate-spin text-[var(--color-oatmeal-brown)]" size={32} />
        백테스트 개요를 분석하는 중입니다...
      </div>
    );
  }

  if (error) return <div className="py-10 text-center text-sm text-rose-300">{error}</div>;
  if (!data || !data.summary) {
    return (
      <div className="py-10 text-center text-sm text-zinc-500">
        표시할 백테스트 요약 데이터가 없습니다.
      </div>
    );
  }

  const summary = data.summary;
  const isFailed = data.status === 'FAILED';
  const {
    strategyReturn,
    marketReturn,
    marketLabel,
    totalTrades,
    winCount,
    yearsSinceStart,
    monthlyAvgTrades,
  } = metrics;
  const diffThanMarket = strategyReturn - marketReturn;
  const isBetterThanMarket = diffThanMarket >= 0;

  // Sharp, vivid red for profit. Deep blue for loss.
  const PROFIT_RED = 'text-red-600';
  const LOSS_BLUE = 'text-blue-600';

  const cagrColor = summary.cagr > 0 ? PROFIT_RED : summary.cagr < 0 ? LOSS_BLUE : 'text-zinc-900';
  const winRateColor =
    (summary.winRate ?? 0) > 50
      ? PROFIT_RED
      : (summary.winRate ?? 0) < 50
        ? LOSS_BLUE
        : 'text-zinc-900';

  return (
    <div className="space-y-6 pb-6">
      {isFailed && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          백테스트가 정상 완료되지 않았습니다. 해당 기간의 시장 데이터 부족 가능성이 있습니다.
        </div>
      )}

      {/* 1. Summary Banner (Confetti box) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[1.5rem] border border-orange-100 bg-orange-50/40 p-6 ring-1 ring-orange-100/20"
      >
        <div className="flex items-center gap-6">
          <motion.div
            className="flex h-20 w-20 shrink-0 items-center justify-center overflow-visible"
            animate={{
              scale: [1, 1.1, 1],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <Image
              src={
                (summary.winRate ?? 0) > 50
                  ? '/assets/goodbob.png'
                  : (summary.winRate ?? 0) < 50
                    ? '/assets/sadbob.png'
                    : '/assets/bobborypark.png'
              }
              alt="Mascot"
              width={80}
              height={80}
              className="h-full w-full object-contain drop-shadow-lg"
              priority
            />
          </motion.div>
          <div className="flex flex-col gap-1">
            <h2 className="text-xl leading-tight font-extrabold tracking-tight text-orange-900">
              이 전략대로면 {yearsSinceStart}년 동안{' '}
              <span className={`${PROFIT_RED} font-bold`}>{summary.profit.toLocaleString()}원</span>
              을 벌었어요!
            </h2>
            <p className="text-sm leading-normal font-normal text-orange-800/80">
              {marketLabel} 평균 수익보다{' '}
              <span className="font-bold text-orange-700">
                {formatPercent(Math.abs(diffThanMarket))} {isBetterThanMarket ? '더' : '덜'}
              </span>{' '}
              벌었어요.{' '}
              {isBetterThanMarket
                ? '시장 평균 대비 아주 훌륭한 성적입니다.'
                : '전략을 조금 더 다듬어 보는 것은 어떨까요?'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* 2. Hero Performance Cards */}
      <div className="grid grid-cols-2 gap-4">
        <HeroCard
          variant="white"
          icon={<TrendingUp />}
          label="총 수익률"
          value={`+${formatPercent(summary.totalReturn)}`}
          valueClassName={PROFIT_RED}
          description="백테스트 전체 기간 누적 성과"
        />
        <HeroCard
          variant="white"
          icon={<DollarSign />}
          label="최종 자산"
          value={formatCurrency(summary.totalAsset)}
          valueClassName="text-zinc-900"
          description={`원금 대비 ${summary.profit.toLocaleString()}원 순수익`}
        />
      </div>

      {/* 3. Detailed Metrics Grid */}
      <div className="flex flex-col gap-3">
        <h3 className="px-1 text-[13px] font-bold tracking-tight text-zinc-900">전략 상세 지표</h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DetailCard
            icon={<TrendingUp size={12} />}
            label="1년 평균 수익률"
            value={formatPercent(summary.cagr)}
            valueClassName={cagrColor}
            subLabel="은행 적금과 비교해보세요"
            tooltip="연간 복리 성장률(CAGR)입니다."
          />
          <DetailCard
            icon={<TrendingDown size={12} />}
            label="가장 크게 손실 났던 폭"
            value={`-${formatPercent(summary.mdd)}`}
            valueClassName={LOSS_BLUE}
            subLabel="이 정도는 버틸 수 있어야 해요"
            tooltip="최고점 대비 최대 하락 비율(MDD)입니다."
          />
          <DetailCard
            icon={<Zap size={12} />}
            label="승률"
            value={formatPercent(summary.winRate || 0)}
            valueClassName={winRateColor}
            subLabel={`${totalTrades}번 사서 ${winCount}번 수익`}
            tooltip="성공 수 / 총 매매 수"
          />
          <DetailCard
            icon={<Award size={12} />}
            label="총 매매 횟수"
            value={`${totalTrades}회`}
            subLabel={`한 달 평균 ${monthlyAvgTrades.toFixed(1)}회`}
          />
        </div>
      </div>

      {/* 4. Top 3 Profitable Stocks */}
      <div className="flex flex-col gap-3 pt-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="flex items-center gap-1.5 text-[13px] font-bold tracking-tight text-zinc-900">
            🏆 수익 Top 3 종목
          </h3>
          <button className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600 transition-all hover:bg-zinc-200">
            상세 보기
            <CircleArrowRight size={13} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {topStocks.map((stock, idx) => (
            <div
              key={stock.code}
              className="relative flex h-[100px] flex-col justify-between overflow-hidden rounded-xl border border-zinc-100 bg-white p-3.5 shadow-sm transition-all duration-300 hover:shadow-md"
            >
              <div
                className={`absolute top-0 right-0 h-10 w-10 opacity-[0.05] ${
                  idx === 0 ? 'text-red-500' : idx === 1 ? 'text-blue-500' : 'text-orange-500'
                }`}
              >
                <TrendingUp size={40} style={{ transform: 'translate(8px, -8px)' }} />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className={`inline-flex items-center justify-center rounded-md ${
                      idx === 0
                        ? 'bg-orange-100 text-orange-600'
                        : idx === 1
                          ? 'bg-zinc-100 text-zinc-600'
                          : 'bg-amber-50 text-amber-700'
                    } px-1.5 py-0.5 text-[9px] font-bold`}
                  >
                    {idx + 1}위
                  </span>
                  <span
                    className={`text-[10px] font-bold ${stock.profit >= 0 ? PROFIT_RED : LOSS_BLUE}`}
                  >
                    {stock.profit >= 0 ? '+' : ''}
                    {formatPercent(stock.returnRate)}
                  </span>
                </div>
                <div className="truncate text-[12px] font-bold text-zinc-900">{stock.name}</div>
              </div>
              <div
                className={`text-[11px] font-bold ${stock.profit >= 0 ? PROFIT_RED : LOSS_BLUE}`}
              >
                {formatCurrency(stock.profit)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <BacktestStockInsightModal
        stock={selectedStock}
        backtestId={backtestId}
        strategyLabel={selectedStock ? strategyLabel : null}
        onClose={() => setSelectedStock(null)}
      />
    </div>
  );
}
