import { Wallet, TrendingUp, TrendingDown, Activity, FlaskConical } from 'lucide-react';
import { KpiCard, KpiSkeleton } from './KpiCard';
import { StrategyDef } from '../types';
import { STATUS_CONFIG, PROFIT, LOSS } from '../constants';

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

interface StrategyKpiPanelProps {
  strategy: StrategyDef | null;
  isLoading: boolean;
}

export function StrategyKpiPanel({ strategy, isLoading }: StrategyKpiPanelProps) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
      {/* 헤더: 전략 정보 */}
      <div className="border-b border-zinc-100 px-4 py-3 lg:px-5">
        {strategy ? (
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
              <strategy.icon className={cn('h-5 w-5', strategy.color)} />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="truncate text-base font-bold text-zinc-900">{strategy.name}</h3>
                <span
                  className={cn(
                    'shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-medium',
                    STATUS_CONFIG[strategy.status].className,
                  )}
                >
                  {STATUS_CONFIG[strategy.status].label}
                </span>
              </div>
              <p className="truncate text-sm text-zinc-500">{strategy.description}</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
              <FlaskConical className="h-5 w-5 text-zinc-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-400">전략을 선택해주세요</h3>
              <p className="text-[11px] text-zinc-400">
                상단에서 전략을 선택하면 상세 정보가 표시됩니다
              </p>
            </div>
          </div>
        )}
      </div>

      {/* KPI 카드 그리드 */}
      <div className="p-3 lg:p-4">
        {isLoading || !strategy ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {[...Array(5)].map((_, i) => (
              <KpiSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
            {/* 총 자산 */}
            <KpiCard
              icon={<Wallet className="h-3.5 w-3.5 text-[var(--color-oatmeal-brown)]" />}
              iconBg="bg-[var(--color-oatmeal-brown)]/10"
              label="총 자산"
              value={`₩${strategy.kpis.totalAsset}`}
            />

            {/* 당일 수익: 금액과 퍼센트를 분리 */}
            <KpiCard
              icon={
                strategy.kpis.dailyReturnPercent >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" style={{ color: PROFIT }} />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" style={{ color: LOSS }} />
                )
              }
              iconBg={strategy.kpis.dailyReturnPercent >= 0 ? 'bg-[#16a34a]/10' : 'bg-[#dc2626]/10'}
              label="당일 수익"
              value={strategy.kpis.dailyReturn}
              subValue={`${strategy.kpis.dailyReturnPercent >= 0 ? '+' : ''}${strategy.kpis.dailyReturnPercent}%`}
              valueColor={strategy.kpis.dailyReturnPercent >= 0 ? PROFIT : LOSS}
            />

            {/* 누적 수익률 */}
            <KpiCard
              icon={
                strategy.kpis.returnPositive ? (
                  <TrendingUp className="h-3.5 w-3.5" style={{ color: PROFIT }} />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" style={{ color: LOSS }} />
                )
              }
              iconBg={strategy.kpis.returnPositive ? 'bg-[#16a34a]/10' : 'bg-[#dc2626]/10'}
              label="누적 수익률"
              value={strategy.kpis.totalReturn}
              valueColor={strategy.kpis.returnPositive ? PROFIT : LOSS}
            />

            {/* 최대낙폭 */}
            <KpiCard
              icon={<TrendingDown className="h-3.5 w-3.5" style={{ color: LOSS }} />}
              iconBg="bg-[#dc2626]/10"
              label="최대낙폭"
              value={strategy.kpis.mdd}
              valueColor={LOSS}
            />

            {/* 승률 */}
            <KpiCard
              icon={<Activity className="h-3.5 w-3.5 text-[var(--color-oatmeal-brown)]" />}
              iconBg="bg-[var(--color-oatmeal-brown)]/10"
              label="승률"
              value={strategy.kpis.winRate}
            />
          </div>
        )}
      </div>
    </section>
  );
}
