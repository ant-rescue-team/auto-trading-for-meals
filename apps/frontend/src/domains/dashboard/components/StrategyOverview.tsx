'use client';

import { ChevronRight } from 'lucide-react';
import { StrategyDef } from '../types';
import { STATUS_CONFIG, PROFIT, LOSS, formatKRW } from '../constants';

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

interface StrategyOverviewProps {
  strategies: StrategyDef[];
  activeStrategyId: string;
  totalAsset: number;
  totalDailyReturn: number;
  onSelect: (id: string) => void;
}

export function StrategyOverview({
  strategies,
  activeStrategyId,
  totalAsset,
  totalDailyReturn,
  onSelect,
}: StrategyOverviewProps) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 lg:px-5">
        <h2 className="text-base font-semibold text-zinc-900">전체 전략 현황</h2>
        <div className="flex items-center gap-3 text-sm text-zinc-500">
          <span className="font-mono">총 자산: ₩{formatKRW(totalAsset)}</span>
          <span
            className="font-mono font-medium"
            style={{ color: totalDailyReturn >= 0 ? PROFIT : LOSS }}
          >
            오늘: {totalDailyReturn >= 0 ? '+' : ''}₩{formatKRW(Math.abs(totalDailyReturn))}
          </span>
        </div>
      </div>
      <div className="p-4 lg:p-5">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-5">
          {strategies.map((s) => {
            const Icon = s.icon;
            const isActive = s.id === activeStrategyId;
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
                  <div className="flex items-center gap-1.5">
                    <Icon
                      className={cn('h-5 w-5 transition-transform group-hover:scale-110', s.color)}
                    />
                    <span
                      className={cn(
                        'rounded-full border px-1.5 py-0.5 text-[9px] font-medium',
                        STATUS_CONFIG[s.status].className,
                      )}
                    >
                      {STATUS_CONFIG[s.status].label}
                    </span>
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
        </div>
      </div>
    </section>
  );
}
