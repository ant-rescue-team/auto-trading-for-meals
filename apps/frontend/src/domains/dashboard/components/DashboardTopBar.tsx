'use client';

import { Clock, FlaskConical, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { StrategyDef, ElapsedTime } from '../types';
import { useMarketStatus } from '../hooks/useMarketStatus';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

interface DashboardTopBarProps {
  strategy: StrategyDef | null;
  isTrading: boolean;
  isPaused: boolean;
  elapsedTime: ElapsedTime;
}

/** 투자 모드(모의/실전) 전환 토글 */
function TradingModeToggle() {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const setInvestmentMode = useBrokerStore((s) => s.setInvestmentMode);

  return (
    <div className="hidden h-10 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1 sm:flex">
      <button
        onClick={() => setInvestmentMode('paper')}
        className={cn(
          'rounded-md px-3 py-1 text-[11px] font-semibold transition-colors',
          investmentMode === 'paper'
            ? 'bg-sky-500 text-white shadow-sm'
            : 'text-zinc-500 hover:text-zinc-700',
        )}
      >
        모의투자
      </button>
      <button
        onClick={() => setInvestmentMode('live')}
        className={cn(
          'rounded-md px-3 py-1 text-[11px] font-semibold transition-colors',
          investmentMode === 'live'
            ? 'bg-[#dc2626] text-white shadow-sm'
            : 'text-zinc-500 hover:text-zinc-700',
        )}
      >
        실전투자
      </button>
    </div>
  );
}

/** 시장 상태 배지 */
function MarketStatusBadge() {
  const { isOpen, label, subLabel } = useMarketStatus();

  return (
    <div
      className={cn(
        'hidden h-10 items-center gap-2 rounded-lg border px-3 py-1.5 sm:flex',
        isOpen ? 'border-[#16a34a]/20 bg-[#16a34a]/5' : 'border-zinc-200 bg-zinc-50',
      )}
    >
      {/* 상태 점 */}
      <span
        className={cn(
          'h-2 w-2 rounded-full',
          isOpen ? 'animate-pulse bg-[#16a34a]' : 'bg-zinc-400',
        )}
      />
      <div className="flex flex-col leading-tight">
        <span
          className={cn('text-[11px] font-semibold', isOpen ? 'text-[#16a34a]' : 'text-zinc-600')}
        >
          {label}
        </span>
        <span className="text-[9px] text-zinc-400">{subLabel}</span>
      </div>
    </div>
  );
}

export function DashboardTopBar({
  strategy,
  isTrading,
  isPaused,
  elapsedTime,
}: DashboardTopBarProps) {
  const isActive = isTrading || isPaused;

  return (
    <div className="shrink-0 border-b border-zinc-200 bg-white">
      <div className="flex items-center justify-between gap-4 px-4 py-3 lg:px-6">
        {/* Left: running strategy info */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {isActive && strategy ? (
            <>
              <div
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg',
                  isPaused ? 'bg-amber-100' : 'bg-[#16a34a]/10',
                )}
              >
                <strategy.icon className={cn('h-4 w-4', strategy.color)} />
              </div>
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-2">
                  <span className="truncate text-base font-semibold text-zinc-900">
                    {strategy.name}
                  </span>
                  {isPaused ? (
                    <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                      일시정지
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full border border-[#16a34a]/20 bg-[#16a34a]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#16a34a]">
                      실행 중
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-sm text-zinc-500">
                  <Clock className="h-3 w-3" />
                  <span className="font-mono">
                    {pad(elapsedTime.hours)}:{pad(elapsedTime.minutes)}:{pad(elapsedTime.seconds)}
                  </span>
                  <span className="text-zinc-400">({elapsedTime.days}일)</span>
                  <span className="hidden sm:inline">
                    {isPaused ? '일시정지 중' : '동안 실행 중'}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <FlaskConical className="h-5 w-5 shrink-0 text-zinc-400" />
              <div className="flex flex-col">
                <span className="text-sm font-medium text-zinc-500">전략 대기 중</span>
                <span className="text-xs text-zinc-400">전략을 선택하고 시작하세요</span>
              </div>
            </>
          )}
        </div>

        {/* Right: market status + controls */}
        <div className="flex shrink-0 items-center gap-2">
          {/* 모의투자 / 실전투자 토글 */}
          <TradingModeToggle />

          {/* 시장 개장 상태 배지 */}
          <MarketStatusBadge />

          {/* 매매 제어 버튼 대신 자동매매 탭 이동 버튼 */}
          <div className="flex gap-1.5">
            <Link
              href="/broker"
              className="flex h-10 items-center gap-1.5 rounded-md bg-[#16a34a] px-3 text-xs font-medium text-white transition-colors hover:bg-[#15803d]"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">자동매매 하러 가기</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
