'use client';

import { Clock, FlaskConical, CheckCircle, Play, Pause } from 'lucide-react';
import { SettingsMenu } from './SettingsMenu';
import { StrategyDef, ElapsedTime } from '../types';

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
  elapsedTime: ElapsedTime;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
}

export function DashboardTopBar({
  strategy,
  isConnected,
  isTrading,
  elapsedTime,
  onStart,
  onPause,
  onStop,
}: DashboardTopBarProps) {
  return (
    <div className="shrink-0 border-b border-zinc-200 bg-white">
      <div className="flex items-center justify-between gap-4 px-4 py-3 lg:px-6">
        {/* Left: running strategy info */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {isTrading && strategy ? (
            <>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#16a34a]/10">
                <strategy.icon className={cn('h-4 w-4', strategy.color)} />
              </div>
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-2">
                  <span className="truncate text-base font-semibold text-zinc-900">
                    {strategy.name}
                  </span>
                  <span className="shrink-0 rounded-full border border-[#16a34a]/20 bg-[#16a34a]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#16a34a]">
                    실행 중
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-zinc-500">
                  <Clock className="h-3 w-3" />
                  <span className="font-mono">
                    {pad(elapsedTime.hours)}:{pad(elapsedTime.minutes)}:{pad(elapsedTime.seconds)}
                  </span>
                  <span className="text-zinc-400">({elapsedTime.days}일)</span>
                  <span className="hidden sm:inline">동안 실행 중</span>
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
          <div className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 sm:flex">
            <CheckCircle className="h-3.5 w-3.5 text-[#16a34a]" />
            <span className="text-xs font-medium text-zinc-700">시장 개장</span>
          </div>

          <div className="flex gap-2">
            {!isTrading ? (
              <button
                disabled={!isConnected}
                onClick={onStart}
                className="flex h-8 items-center gap-1.5 rounded-md bg-[#16a34a] px-3 text-xs font-medium text-white transition-colors hover:bg-[#15803d] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">시작</span>
              </button>
            ) : (
              <button
                onClick={onPause}
                className="flex h-8 items-center gap-1.5 rounded-md border border-amber-400/50 px-3 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-50"
              >
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">정지</span>
              </button>
            )}

            <div className="relative">
              <SettingsMenu isTrading={isTrading} onStop={onStop} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
