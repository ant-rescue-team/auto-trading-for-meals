'use client';

import { Clock, FlaskConical, Play, Pause, RotateCcw } from 'lucide-react';
import { SettingsMenu } from './SettingsMenu';
import { StrategyDef, ElapsedTime } from '../types';
import { useMarketStatus } from '../hooks/useMarketStatus';

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

interface DashboardTopBarProps {
  strategy: StrategyDef | null;
  isConnected: boolean;
  isTrading: boolean;
  isPaused: boolean;
  elapsedTime: ElapsedTime;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

/** 시장 상태 배지 */
function MarketStatusBadge() {
  const { isOpen, label, subLabel } = useMarketStatus();

  return (
    <div
      className={cn(
        'hidden items-center gap-2 rounded-lg border px-3 py-1.5 sm:flex',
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
  isConnected,
  isTrading,
  isPaused,
  elapsedTime,
  onStart,
  onPause,
  onResume,
  onStop,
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
          {/* 시장 개장 상태 배지 */}
          <MarketStatusBadge />

          {/* 매매 제어 버튼 */}
          <div className="flex gap-1.5">
            {!isActive ? (
              /* 시작 */
              <button
                disabled={!isConnected}
                onClick={onStart}
                className="flex h-8 items-center gap-1.5 rounded-md bg-[#16a34a] px-3 text-xs font-medium text-white transition-colors hover:bg-[#15803d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">시작</span>
              </button>
            ) : isPaused ? (
              /* 일시정지 상태 → 재개 버튼 */
              <button
                onClick={onResume}
                className="flex h-8 items-center gap-1.5 rounded-md bg-[#16a34a] px-3 text-xs font-medium text-white transition-colors hover:bg-[#15803d]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">재개</span>
              </button>
            ) : (
              /* 실행 중 → 일시정지 버튼 */
              <button
                onClick={onPause}
                className="flex h-8 items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-50 px-3 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100"
              >
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">일시정지</span>
              </button>
            )}

            <div className="relative">
              <SettingsMenu isTrading={isActive} onStop={onStop} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
