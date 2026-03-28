'use client';

import { useRouter } from 'next/navigation';

import { useState, useEffect, useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { ArrowUpRight, ArrowDownRight, Link, Terminal, ChevronRight } from 'lucide-react';

// ── Domain: components ────────────────────────────────────────
import { StrategyOverview } from '@/domains/dashboard/components/StrategyOverview';
import { DashboardTopBar } from '@/domains/dashboard/components/DashboardTopBar';
import { ExecutionLogModal } from '@/domains/dashboard/components/ExecutionLogModal';
import { HoldingsModal } from '@/domains/dashboard/components/HoldingsModal';
import { TradesModal } from '@/domains/dashboard/components/TradesModal';
import { ChartTooltip } from '@/domains/dashboard/components/ChartTooltip';

// ── Domain: hooks ─────────────────────────────────────────────
import { useDashboard } from '@/domains/dashboard/hooks/useDashboard';
import { useWorkspaceStrategies } from '@/domains/dashboard/hooks/useWorkspaceStrategies';
import { useHoldings } from '@/domains/trading/hooks/useHoldings';
import { useTrades } from '@/domains/trading/hooks/useTrades';

// ── Domain: data / constants ──────────────────────────────────
import {
  PROFIT,
  UP_COLOR,
  DOWN_COLOR,
  CHART_TIMEFRAMES,
  ChartTimeframe,
} from '@/domains/dashboard/constants';
import type { Holding, Trade } from '@/domains/dashboard/types';
import type { BrokerHolding, BrokerTrade } from '@/domains/broker/api/brokerApi';

// ── 변환 헬퍼: KIS 응답 → 대시보드 표시 타입 ─────────────────
function toHolding(h: BrokerHolding): Holding {
  return {
    name: h.symbolName,
    code: h.symbolCode,
    qty: h.holdingQty,
    avgPrice: h.avgBuyPrice,
    currentPrice: h.currentPrice,
    pnl: h.pnlRate,
  };
}

function toTrade(t: BrokerTrade): Trade {
  return {
    time: t.orderTime,
    type: t.side,
    stock: t.symbolName,
    price: t.price,
    qty: t.quantity,
    pnl: t.pnlRate ?? undefined,
  };
}

// ─────────────────────────────────────────────────────────────
function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

// ── 미니 달력 컴포넌트 ─────────────────────────────────────────
interface TradeDay {
  date: string; // 'YYYY-MM-DD'
  hasBuy: boolean;
  hasSell: boolean;
}
function MiniCalendar({ tradeDays = [] }: { tradeDays?: TradeDay[] }) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const today = useMemo(() => new Date(), []);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay(); // 0=일
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const isToday = (d: number) =>
    d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  // 거래일 맵 생성
  const tradeMap = useMemo(() => {
    const map = new Map<number, { buy: boolean; sell: boolean }>();
    const vYear = viewDate.getFullYear();
    const vMonth = viewDate.getMonth();

    for (const td of tradeDays) {
      const parsed = new Date(td.date);
      if (parsed.getFullYear() === vYear && parsed.getMonth() === vMonth) {
        map.set(parsed.getDate(), { buy: td.hasBuy, sell: td.hasSell });
      }
    }
    return map;
  }, [tradeDays, viewDate]);

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const weeks: (number | null)[][] = [];
  let week: (number | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    week.push(d);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return (
    <div className="select-none">
      {/* 헤더 */}
      <div className="mb-3 flex items-center justify-between">
        <button
          onClick={prevMonth}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <span className="text-sm font-semibold text-zinc-800">
          {year}년 {month + 1}월
        </span>
        <button
          onClick={nextMonth}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* 요일 헤더 */}
      <div className="mb-1 grid grid-cols-7 gap-0">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <div key={d} className="py-1 text-center text-[10px] font-medium text-zinc-400">
            {d}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      {weeks.map((w, wi) => (
        <div key={wi} className="grid grid-cols-7 gap-0">
          {w.map((d, di) => {
            const trade = d !== null ? tradeMap.get(d) : undefined;
            return (
              <div
                key={di}
                className={cn(
                  'relative flex h-9 flex-col items-center justify-center text-xs transition-colors',
                  d === null && 'invisible',
                  d !== null && isToday(d)
                    ? 'rounded-full bg-[#8c7e6a] font-bold text-white shadow-sm'
                    : d !== null
                      ? 'text-zinc-700 hover:rounded-full hover:bg-zinc-100'
                      : '',
                )}
              >
                <span className={cn(d !== null && isToday(d) ? 'relative z-10' : '')}>{d}</span>
                {/* 거래일 점 */}
                {d !== null && trade && (
                  <div
                    className={cn(
                      'absolute bottom-0.5 flex gap-0.5',
                      isToday(d) ? 'bottom-1' : 'bottom-0.5',
                    )}
                  >
                    {trade.buy && (
                      <span
                        className="h-1.5 w-1.5 rounded-full border border-white shadow-[0_0_2px_rgba(0,0,0,0.2)]"
                        style={{ background: UP_COLOR }}
                      />
                    )}
                    {trade.sell && (
                      <span
                        className="h-1.5 w-1.5 rounded-full border border-white shadow-[0_0_2px_rgba(0,0,0,0.2)]"
                        style={{ background: DOWN_COLOR }}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {/* 범례 */}
      <div className="mt-4 flex items-center justify-center gap-4 text-[10px] font-medium text-zinc-500">
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full border border-white shadow-sm"
            style={{ background: UP_COLOR }}
          />
          매수
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full border border-white shadow-sm"
            style={{ background: DOWN_COLOR }}
          />
          매도
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Main dashboard page
// ─────────────────────────────────────────────────────────────
const MAX_PREVIEW = 4; // 보유종목·최근거래 미리보기 최대 개수

export default function DashboardPage() {
  const router = useRouter();
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setHasMounted(true));
  }, []);

  const {
    activeStrategyId,
    isConnected,
    isTrading,
    isPaused,
    isInitializing,
    isLoading,
    chartTimeframe,
    elapsedTime,
    activeSessions,
    setActiveStrategyId,
    setIsConnected,
    setChartTimeframe,
  } = useDashboard();

  const [showLogModal, setShowLogModal] = useState(false);
  const [showHoldingsModal, setShowHoldingsModal] = useState(false);
  const [showTradesModal, setShowTradesModal] = useState(false);

  const { data: strategies = [] } = useWorkspaceStrategies();
  const strategy = strategies.find((s) => s.id === activeStrategyId) ?? strategies[0] ?? null;

  // 전략 목록 로드 후 첫 번째 전략을 자동 선택
  useEffect(() => {
    if (strategies.length > 0 && !activeStrategyId) {
      setActiveStrategyId(strategies[0].id);
    }
  }, [strategies, activeStrategyId, setActiveStrategyId]);

  // ── 실제 KIS 데이터 (증권사 연동 시 자동 활성화, 30초 갱신) ──
  const { data: kisHoldingsRaw, isLoading: holdingsLoading } = useHoldings();
  const { data: kisTradesRaw, isLoading: tradesLoading } = useTrades();

  const holdings: Holding[] = (kisHoldingsRaw || []).map(toHolding);
  const trades: Trade[] = (kisTradesRaw || []).map(toTrade);

  // ── 달력에 거래일 마킹 데이터 생성 ──────────────────────────────
  const tradeDays: TradeDay[] = useMemo(() => {
    if (trades.length === 0) return [];
    // KIS 거래 데이터는 당일 체결 내역이므로 오늘 날짜를 기준으로 매수/매도 분류
    const todayStr = new Date().toISOString().split('T')[0]; // 'YYYY-MM-DD'
    const hasBuy = trades.some((t) => t.type === 'BUY');
    const hasSell = trades.some((t) => t.type === 'SELL');
    return [{ date: todayStr, hasBuy, hasSell }];
  }, [trades]);

  const previewHoldings = holdings.slice(0, MAX_PREVIEW);
  const previewTrades = trades.slice(0, MAX_PREVIEW);
  const hasMoreHoldings = holdings.length > MAX_PREVIEW;
  const hasMoreTrades = trades.length > MAX_PREVIEW;

  // ── 차트 데이터 타임프레임 필터링 ──────────────────────────────
  const filteredEquityData = useMemo(() => {
    const data = strategy?.equityData ?? [];
    if (data.length === 0) return [];

    // 전체 히스토리를 유지하고, 표시 간격만 변경한다.
    const sampleByStep = <T,>(items: T[], step: number): T[] => {
      if (step <= 1 || items.length <= 2) return items;
      const sampled: T[] = [];
      for (let i = 0; i < items.length; i += step) {
        sampled.push(items[i]);
      }
      if (sampled[sampled.length - 1] !== items[items.length - 1]) {
        sampled.push(items[items.length - 1]);
      }
      return sampled;
    };

    switch (chartTimeframe) {
      case '1D': {
        return sampleByStep(data, 1);
      }
      case '1W': {
        return sampleByStep(data, 7);
      }
      case '1M': {
        return sampleByStep(data, 30);
      }
    }
  }, [strategy?.equityData, chartTimeframe]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f8f6f0]">
      {/* ── Top bar ─────────────────────────────────────────── */}
      <DashboardTopBar
        strategy={strategy}
        isTrading={isTrading}
        isPaused={isPaused}
        elapsedTime={elapsedTime}
      />

      {/* ── Scrollable content ──────────────────────────────── */}
      <div className="relative flex-1 overflow-y-auto">
        {/* Not-connected overlay */}
        {hasMounted && !isInitializing && !isConnected && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/70 backdrop-blur-sm">
            <div className="mx-4 flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xl">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
                <Link className="h-8 w-8 text-zinc-400" />
              </div>
              <div className="text-center">
                <h3 className="mb-2 text-lg font-bold text-zinc-900">
                  증권사 계좌 연동이 필요합니다
                </h3>
                <p className="text-sm text-zinc-500">
                  자동매매 기능을 사용하려면 먼저 증권사 계좌를 연동해주세요.
                </p>
              </div>
              <button
                onClick={() => router.push('/broker')}
                className="w-full rounded-lg bg-[var(--color-oatmeal-brown)] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6b5f42]"
              >
                계좌 연동하러 가기
              </button>
            </div>
          </div>
        )}

        <div
          className={cn(
            'flex flex-col gap-6 p-5 lg:p-7',
            hasMounted && !isInitializing && !isConnected && 'pointer-events-none blur-sm',
          )}
        >
          {/* ── Section 1: 전략 현황 ─────────────────────────── */}
          <StrategyOverview strategies={strategies} activeSessions={activeSessions} />

          {/* ── Section 2: (삭제됨) ───────────────────────────── */}

          {/* ── Section 3+4: 2×2 그리드 ───────────────────────── */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* [Row 1, Col 1] 보유 종목 */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-zinc-900">보유 종목</h3>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                    {holdings.length}종목
                  </span>
                </div>
                {hasMoreHoldings && (
                  <button
                    onClick={() => setShowHoldingsModal(true)}
                    className="flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-800"
                  >
                    더 보기
                    <ChevronRight className="h-3 w-3" />
                  </button>
                )}
              </div>
              {strategy ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-zinc-100">
                        <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500 lg:px-6">
                          종목
                        </th>
                        <th className="px-2 py-3 text-right text-xs font-semibold text-zinc-500">
                          수량
                        </th>
                        <th className="px-2 py-3 text-right text-xs font-semibold text-zinc-500">
                          현재가
                        </th>
                        <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 lg:px-6">
                          손익률
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewHoldings.map((h) => (
                        <tr
                          key={h.code}
                          className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50"
                        >
                          <td className="px-5 py-3.5 lg:px-6">
                            <p className="text-sm font-medium text-zinc-900">{h.name}</p>
                            <p className="font-mono text-[10px] text-zinc-400">{h.code}</p>
                          </td>
                          <td className="px-2 py-3.5 text-right font-mono text-sm text-zinc-700">
                            {h.qty}
                          </td>
                          <td className="px-2 py-3.5 text-right font-mono text-sm text-zinc-700">
                            {h.currentPrice.toLocaleString()}원
                          </td>
                          <td className="px-5 py-3.5 text-right lg:px-6">
                            <span
                              className="inline-flex items-center gap-0.5 font-mono text-sm font-semibold"
                              style={{ color: h.pnl >= 0 ? UP_COLOR : DOWN_COLOR }}
                            >
                              {h.pnl >= 0 ? (
                                <ArrowUpRight className="h-3 w-3" />
                              ) : (
                                <ArrowDownRight className="h-3 w-3" />
                              )}
                              {h.pnl >= 0 ? '+' : ''}
                              {h.pnl.toFixed(2)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {hasMoreHoldings && (
                    <button
                      onClick={() => setShowHoldingsModal(true)}
                      className="w-full border-t border-zinc-50 py-3 text-center text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-50 hover:text-zinc-600"
                    >
                      {holdings.length - MAX_PREVIEW}개 종목 더 보기
                    </button>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center">
                  <p className="text-sm text-zinc-400">전략을 선택하면 보유 종목이 표시됩니다</p>
                </div>
              )}
            </section>

            {/* [Row 1, Col 2] 최근 거래 */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-zinc-900">최근 거래</h3>
                  {hasMoreTrades && (
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                      {trades.length}건
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {hasMoreTrades && (
                    <button
                      onClick={() => setShowTradesModal(true)}
                      className="flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-800"
                    >
                      더 보기
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    onClick={() => setShowLogModal(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-zinc-100"
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    실행 로그
                  </button>
                </div>
              </div>
              <div className="p-5 lg:p-6">
                {strategy ? (
                  <div className="flex flex-col gap-3">
                    {previewTrades.map((trade, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-3.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full"
                            style={{
                              background:
                                trade.type === 'BUY' ? `${UP_COLOR}18` : `${DOWN_COLOR}18`,
                            }}
                          >
                            {trade.type === 'BUY' ? (
                              <ArrowDownRight className="h-3.5 w-3.5" style={{ color: UP_COLOR }} />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" style={{ color: DOWN_COLOR }} />
                            )}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-zinc-900">{trade.stock}</p>
                            <p className="text-xs text-zinc-500">
                              {trade.price.toLocaleString()}원 × {trade.qty}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {trade.pnl !== undefined ? (
                            <span
                              className="font-mono text-sm font-bold"
                              style={{ color: trade.pnl >= 0 ? UP_COLOR : DOWN_COLOR }}
                            >
                              {trade.pnl >= 0 ? '+' : ''}
                              {trade.pnl.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-zinc-400">{trade.time}</span>
                          )}
                        </div>
                      </div>
                    ))}
                    {hasMoreTrades && (
                      <button
                        onClick={() => setShowTradesModal(true)}
                        className="w-full rounded-xl border border-zinc-100 py-2.5 text-center text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-50 hover:text-zinc-600"
                      >
                        {trades.length - MAX_PREVIEW}건 더 보기
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="py-6 text-center">
                    <p className="text-sm text-zinc-400">전략을 선택하면 최근 거래가 표시됩니다</p>
                  </div>
                )}
              </div>
            </section>

            {/* [Row 2, Col 1] 자산 추이 */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">자산 추이</h3>
                <div className="flex gap-1">
                  {CHART_TIMEFRAMES.map((tf) => (
                    <button
                      key={tf}
                      onClick={() => setChartTimeframe(tf as ChartTimeframe)}
                      className={cn(
                        'h-6 rounded px-2 text-[10px] font-medium transition-colors',
                        chartTimeframe === tf
                          ? 'bg-[var(--color-oatmeal-green)] text-[var(--color-oatmeal-brown)]'
                          : 'text-zinc-500 hover:bg-zinc-100',
                      )}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-5 lg:p-6">
                <div className="h-[220px]">
                  {strategy ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={filteredEquityData}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id={`grad-${strategy.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={PROFIT} stopOpacity={0.2} />
                            <stop offset="95%" stopColor={PROFIT} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10, fill: '#a1a1aa' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: '#a1a1aa' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v: number) => `${(v / 1000000).toFixed(1)}M`}
                        />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke={PROFIT}
                          strokeWidth={2}
                          fill={`url(#grad-${strategy.id})`}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <p className="text-xs text-zinc-400">전략을 선택하면 차트가 표시됩니다</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* [Row 2, Col 2] 달력 */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">달력</h3>
              </div>
              <div className="px-5 py-4 lg:px-6">
                <MiniCalendar tradeDays={tradeDays} />
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────── */}

      {showLogModal && (
        <ExecutionLogModal
          strategy={strategy}
          isTrading={isTrading}
          onClose={() => setShowLogModal(false)}
        />
      )}

      {showHoldingsModal && (
        <HoldingsModal
          strategyName={strategy?.name ?? '전략'}
          holdings={holdings}
          onClose={() => setShowHoldingsModal(false)}
        />
      )}

      {showTradesModal && (
        <TradesModal
          strategyName={strategy?.name ?? '전략'}
          trades={trades}
          onClose={() => setShowTradesModal(false)}
        />
      )}
    </div>
  );
}
