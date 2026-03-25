import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import {
  Loader2,
  Calendar,
  Wallet,
  PieChart as PieIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { StrategyBacktestEventsResult } from '@/domains/strategy/api/strategyBacktestApi';
import { getColorByCode, getMonochromaticColors } from './BacktestResultUtils';

interface BacktestCompositionPieProps {
  loading: boolean;
  error: string | null;
  data: StrategyBacktestEventsResult | null;
}

type BacktestEvent = StrategyBacktestEventsResult['events'][number];
type BacktestPosition = BacktestEvent['positions'][number];
type CompositionChartPoint = {
  date: string;
  totalAsset: number;
  cash: number;
  positions: BacktestPosition[];
  dailyEvents: BacktestEvent[];
};
type PieSlice = {
  name: string;
  code: string;
  value: number;
  marketValue: number;
};

export function BacktestCompositionPie({ loading, error, data }: BacktestCompositionPieProps) {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(() => {
    if (!data) return [];
    const dateMap = new Map<string, CompositionChartPoint>();
    data.events.forEach((event) => {
      if (!dateMap.has(event.eventDate)) {
        dateMap.set(event.eventDate, {
          date: event.eventDate,
          totalAsset: event.totalAsset,
          cash: event.cash,
          positions: event.positions,
          dailyEvents: [event],
        });
      } else {
        const existing = dateMap.get(event.eventDate);
        if (!existing) return;
        existing.dailyEvents.push(event);
        existing.totalAsset = event.totalAsset;
        existing.cash = event.cash;
        existing.positions = event.positions;
      }
    });
    return Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  const activeIndex = useMemo(() => {
    if (!chartData.length) return 0;
    if (currentIndex == null) return chartData.length - 1;
    return Math.min(Math.max(0, currentIndex), chartData.length - 1);
  }, [chartData.length, currentIndex]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const wheelHandler = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        if (!chartData.length) return;
        const direction = e.deltaY > 0 ? 1 : -1;
        setCurrentIndex((prev) => {
          const base = prev ?? chartData.length - 1;
          const next = base + direction;
          return Math.min(Math.max(0, next), chartData.length - 1);
        });
      }
    };
    container.addEventListener('wheel', wheelHandler, { passive: false });
    return () => container.removeEventListener('wheel', wheelHandler);
  }, [chartData.length]);

  const currentData = chartData[activeIndex];

  const allPossibleSymbols = useMemo(() => {
    if (!data) return [];
    const symbols = new Set<string>();
    data.events.forEach((event) => {
      event.positions.forEach((p) => symbols.add(p.code));
    });
    return Array.from(symbols).sort();
  }, [data]);

  const colorMap = useMemo(() => {
    if (!data) return {};
    return getMonochromaticColors(data.events);
  }, [data]);

  const pieData = useMemo(() => {
    if (!currentData) return [];
    const items: PieSlice[] = [];

    allPossibleSymbols.forEach((code) => {
      const p = currentData.positions.find((pos) => pos.code === code);
      if (p && p.weight > 0) {
        items.push({
          name: p.name,
          code: p.code,
          value: p.weight,
          marketValue: p.marketValue,
        });
      }
    });

    // Sort assets descending by weight for visual structure
    items.sort((a, b) => b.value - a.value);

    const cashWeight = (currentData.cash / currentData.totalAsset) * 100;
    if (cashWeight > 0) {
      items.unshift({
        name: '현금',
        code: 'cash',
        value: cashWeight,
        marketValue: currentData.cash,
      });
    }

    return items;
  }, [currentData, allPossibleSymbols]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sm text-zinc-400">
        <Loader2 className="mb-3 animate-spin text-[var(--color-oatmeal-brown)]" size={32} />
        데이터를 분석하고 있습니다...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sm text-red-400">
        {error}
      </div>
    );
  }

  if (!currentData) return null;

  return (
    <div className="flex h-full flex-col gap-4" ref={containerRef}>
      <div className="relative mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50/50 px-6 py-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-[var(--color-oatmeal-brown)]" />
                <span className="font-mono text-lg font-black tracking-tight text-black">
                  {currentData.date}
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-hidden border-l border-zinc-200 pl-4">
                <div className="scrollbar-none flex gap-1 overflow-x-auto py-0.5">
                  {currentData.dailyEvents?.map((ev, idx) => (
                    <div
                      key={idx}
                      className="flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 shadow-sm"
                    >
                      <span
                        className={`rounded-sm px-1 text-[8px] font-black uppercase ${
                          ev.eventType === 'BUY'
                            ? 'bg-blue-100 text-blue-600'
                            : ev.eventType === 'SELL'
                              ? 'bg-red-100 text-red-600'
                              : 'bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        {ev.eventType === 'REBALANCE' ? '리밸런싱' : ev.eventType}
                      </span>
                      <span className="max-w-[80px] truncate text-[10px] font-bold text-zinc-700">
                        {ev.triggerName === 'Portfolio'
                          ? '포트폴리오'
                          : ev.triggerName || '포트폴리오'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-[10px] font-black tracking-widest text-zinc-400 uppercase">
              <span className="text-sm text-[var(--color-oatmeal-brown)]">{activeIndex + 1}</span> /{' '}
              {chartData.length} DAYS
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() =>
                setCurrentIndex((prev) => Math.max(0, (prev ?? chartData.length - 1) - 1))
              }
              disabled={activeIndex === 0}
              className="p-1.5 text-zinc-500 transition-all hover:text-zinc-900 disabled:opacity-20"
            >
              <ChevronLeft size={16} className="text-zinc-600" />
            </button>
            <div className="group relative flex h-2.5 flex-1 items-center">
              <div className="absolute inset-0 flex items-center">
                <div className="h-2 w-full rounded-full border border-zinc-200/50 bg-zinc-100" />
              </div>
              <input
                type="range"
                min={0}
                max={chartData.length - 1}
                value={activeIndex}
                onChange={(e) => setCurrentIndex(Number(e.target.value))}
                className="relative z-10 h-2 w-full cursor-pointer appearance-none bg-transparent accent-[var(--color-oatmeal-brown)]"
              />
            </div>
            <button
              onClick={() =>
                setCurrentIndex((prev) =>
                  Math.min(chartData.length - 1, (prev ?? chartData.length - 1) + 1),
                )
              }
              disabled={activeIndex === chartData.length - 1}
              className="p-1.5 text-zinc-500 transition-all hover:text-zinc-900 disabled:opacity-20"
            >
              <ChevronRight size={16} className="text-zinc-600" />
            </button>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center bg-white px-6 pt-2 pb-4">
          <div className="absolute top-4 left-6 z-10 text-left">
            <div className="flex items-center gap-1.5 text-[10px] font-black tracking-widest text-zinc-400 uppercase">
              <Wallet size={12} className="text-[var(--color-oatmeal-brown)]" />총 포트폴리오 가치
            </div>
            <div className="mt-0.5 font-mono text-xl leading-none font-black tracking-tighter text-black">
              {currentData.totalAsset.toLocaleString()}
              <span className="ml-1 text-[12px] font-bold text-zinc-400 uppercase">KRW</span>
            </div>
          </div>

          <div className="relative h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart style={{ outline: 'none' }}>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={75}
                  outerRadius={115}
                  paddingAngle={2}
                  minAngle={15}
                  startAngle={90}
                  endAngle={450}
                  dataKey="value"
                  stroke="#fff"
                  strokeWidth={2}
                  isAnimationActive={false}
                  label={({ cx, cy, midAngle, innerRadius, outerRadius, value, name, fill }) => {
                    if (
                      cx === undefined ||
                      cy === undefined ||
                      midAngle === undefined ||
                      outerRadius === undefined
                    )
                      return null;
                    const RADIAN = Math.PI / 180;
                    const sin = Math.sin(-RADIAN * midAngle);
                    const cos = Math.cos(-RADIAN * midAngle);
                    const sx = cx + (outerRadius + 8) * cos;
                    const sy = cy + (outerRadius + 8) * sin;
                    const mx = cx + (outerRadius + 26) * cos;
                    const my = cy + (outerRadius + 26) * sin;
                    const ex = mx + (cos >= 0 ? 1 : -1) * 18;
                    const ey = my;
                    const textAnchor = cos >= 0 ? 'start' : 'end';
                    return (
                      <g>
                        <path
                          d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`}
                          stroke={fill}
                          fill="none"
                          strokeWidth={1.5}
                          opacity={0.3}
                        />
                        <circle cx={ex} cy={ey} r={2.5} fill={fill} />
                        <text
                          x={ex + (cos >= 0 ? 1 : -1) * 10}
                          y={ey}
                          textAnchor={textAnchor}
                          dominantBaseline="central"
                          className="fill-slate-800 text-[11px] font-black"
                        >
                          {name}
                        </text>
                        <text
                          x={ex + (cos >= 0 ? 1 : -1) * 10}
                          y={ey}
                          dy={16}
                          textAnchor={textAnchor}
                          dominantBaseline="central"
                          className="fill-slate-500 font-mono text-[10px] font-bold"
                        >
                          {value.toFixed(1)}%
                        </text>
                      </g>
                    );
                  }}
                >
                  {pieData.map((entry, index) => {
                    const cellColor = colorMap[entry.code] || '#cbd5e1';
                    return (
                      <Cell key={`cell-${index}`} fill={cellColor} style={{ outline: 'none' }} />
                    );
                  })}
                </Pie>
                <Tooltip
                  isAnimationActive={false}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const tooltipData = payload[0]?.payload as PieSlice | undefined;
                      if (!tooltipData) return null;
                      return (
                        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xl">
                          <div className="mb-2 flex items-center gap-2">
                            <div
                              className="h-3 w-3 rounded-md"
                              style={{ background: colorMap[tooltipData.code] || '#cbd5e1' }}
                            />
                            <span className="text-[11px] font-black text-slate-800">
                              {tooltipData.name}
                            </span>
                          </div>
                          <div className="mb-0.5 text-xs font-bold text-slate-500">
                            {tooltipData.marketValue.toLocaleString()}원
                          </div>
                          <div className="text-lg leading-none font-black text-[var(--color-oatmeal-brown)]">
                            {tooltipData.value.toFixed(1)}%
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
