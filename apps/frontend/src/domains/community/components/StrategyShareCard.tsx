import React from 'react';
import {
  Target,
  TrendingUp,
  TrendingDown,
  Percent,
  Layers,
  Crosshair,
  ShieldAlert,
  LogOut,
  CheckCircle2,
} from 'lucide-react';

interface StrategyCardData {
  name: string;
  totalReturn?: string;
  mdd?: string;
  winRate?: string;
  // Old formats handling for backwards compatibility
  maxLeverage?: string;
  rebalancePeriod?: string;
  targetVolatility?: string;
  targetMode?: string;
  status?: string;
  // New formats
  universe?: { targetMode: string; markets: string };
  entry?: string;
  market?: string;
  risk?: string;
  exit?: string;
}

export default function StrategyShareCard({ dataStr }: { dataStr: string }) {
  let data: StrategyCardData | null = null;

  try {
    data = JSON.parse(dataStr);
  } catch (_) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-500">
        잘못된 전략 데이터 구조입니다.
      </div>
    );
  }

  if (!data) return null;

  const isRealValue = (v?: string) => !!v && v !== '-';
  const hasKpis =
    isRealValue(data.totalReturn) || isRealValue(data.mdd) || isRealValue(data.winRate);
  const hasConfig = data.maxLeverage || data.rebalancePeriod || data.targetVolatility;
  const hasModules = data.universe || data.entry || data.market || data.risk || data.exit;

  return (
    <div className="group my-6 flex w-full max-w-2xl flex-col overflow-hidden rounded-[20px] border border-zinc-200 bg-white shadow-sm transition-all hover:shadow-md">
      {/* Header Area */}
      <div className="relative flex flex-col gap-1.5 border-b border-zinc-100 bg-[#fdfaf5] p-5">
        <div className="mb-1 flex items-center gap-2">
          <span className="rounded-full bg-[var(--color-oatmeal-brown)]/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-oatmeal-brown)] uppercase">
            Strategy Profile
          </span>
          {data.status && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${data.status === 'active' ? 'border border-[#16a34a]/20 bg-[#16a34a]/10 text-[#16a34a]' : 'border border-zinc-200 bg-zinc-100 text-zinc-500'}`}
            >
              {data.status === 'active' ? '● 가동 중' : '대기 중'}
            </span>
          )}
        </div>
        <h3 className="text-xl font-bold text-zinc-900">{data.name}</h3>
      </div>

      <div className="flex flex-col gap-6 p-6">
        {/* KPI Section */}
        {hasKpis && (
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
                <TrendingUp size={14} className="text-[#ef4444]" /> 누적 수익률
              </span>
              <span className="text-xl font-bold text-zinc-900">{data.totalReturn || '-'}</span>
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
                <TrendingDown size={14} className="text-blue-500" /> 최대 낙폭 (MDD)
              </span>
              <span className="text-xl font-bold text-zinc-900">{data.mdd || '-'}</span>
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
                <Percent size={14} className="text-[#16a34a]" /> 승률
              </span>
              <span className="text-xl font-bold text-zinc-900">{data.winRate || '-'}</span>
            </div>
          </div>
        )}

        {/* Modules Section */}
        {hasModules && (
          <div className="flex flex-col gap-3 border-t border-zinc-100 pt-5">
            <h4 className="mb-1 flex items-center gap-1.5 text-[13px] font-bold text-zinc-800">
              <Target size={16} className="text-[var(--color-oatmeal-brown)]" />
              전략 세부 필터 (공개됨)
            </h4>
            <div className="flex flex-col gap-3">
              {data.universe && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--color-oatmeal-brown)]/20 bg-[#fdfaf5] p-3.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--color-oatmeal-brown)]">
                    <Layers size={14} /> 유니버스 설정
                  </div>
                  <div className="pl-5 text-[13px] text-zinc-700">
                    <span className="font-semibold text-zinc-900">{data.universe.targetMode}</span>
                    {data.universe.markets && (
                      <span className="ml-1 text-zinc-500">({data.universe.markets})</span>
                    )}
                  </div>
                </div>
              )}
              {data.entry && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-600">
                    <Crosshair size={14} /> 진입 조건
                  </div>
                  <div className="pl-5 font-mono text-[13px] whitespace-pre-wrap text-zinc-700">
                    {data.entry}
                  </div>
                </div>
              )}
              {data.market && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-600">
                    <TrendingUp size={14} /> 시장 필터
                  </div>
                  <div className="pl-5 font-mono text-[13px] whitespace-pre-wrap text-zinc-700">
                    {data.market}
                  </div>
                </div>
              )}
              {data.risk && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-600">
                    <ShieldAlert size={14} /> 리스크 관리
                  </div>
                  <div className="pl-5 font-mono text-[13px] whitespace-pre-wrap text-zinc-700">
                    {data.risk}
                  </div>
                </div>
              )}
              {data.exit && (
                <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-zinc-600">
                    <LogOut size={14} /> 청산 조건
                  </div>
                  <div className="pl-5 font-mono text-[13px] whitespace-pre-wrap text-zinc-700">
                    {data.exit}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Legacy Configurations Section */}
        {hasConfig && !hasModules && (
          <div className="flex flex-col gap-3 border-t border-zinc-100 pt-5">
            <h4 className="flex items-center gap-1.5 text-[13px] font-bold text-zinc-800">
              <CheckCircle2 size={16} className="text-zinc-500" />
              기본 설정 값
            </h4>
            <div className="flex flex-wrap gap-2 text-[13px] font-medium text-zinc-700">
              {data.maxLeverage && (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
                  <span className="text-zinc-400">레버리지</span>
                  <span className="font-bold text-zinc-900">{data.maxLeverage}</span>
                </div>
              )}
              {data.rebalancePeriod && (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
                  <span className="text-zinc-400">리밸런싱</span>
                  <span className="font-bold text-zinc-900">{data.rebalancePeriod}</span>
                </div>
              )}
              {data.targetVolatility && (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
                  <span className="text-zinc-400">목표 변동성</span>
                  <span className="font-bold text-zinc-900">{data.targetVolatility}</span>
                </div>
              )}
              {data.targetMode && (
                <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
                  <span className="text-zinc-400">투자 대상</span>
                  <span className="font-bold text-zinc-900">{data.targetMode}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
