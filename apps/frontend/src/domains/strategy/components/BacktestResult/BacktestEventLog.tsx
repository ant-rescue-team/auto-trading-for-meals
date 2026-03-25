import React, { useState, useMemo } from 'react';
import { Loader2, Calendar, PieChart, ArrowRightLeft, DollarSign } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { StrategyBacktestEventsResult } from '@/domains/strategy/api/strategyBacktestApi';
import { getMonochromaticColors } from './BacktestResultUtils';

type BacktestEventLogProps = {
  loading: boolean;
  error: string | null;
  data: StrategyBacktestEventsResult | null;
};

type PortfolioWeightRow = {
  date: string;
  cash: number;
  [key: string]: string | number;
};

const MAX_STACKED_SYMBOLS = 10;

export function BacktestEventLog({ loading, error, data }: BacktestEventLogProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedEventIndex, setSelectedEventIndex] = useState<number | null>(null);

  const { chartData, stackedSymbols, colorMap } = useMemo(() => {
    if (!data) {
      return {
        chartData: [] as PortfolioWeightRow[],
        stackedSymbols: [] as Array<{ code: string; name: string }>,
        colorMap: {} as Record<string, string>,
      };
    }

    const latestByDate = new Map<string, StrategyBacktestEventsResult['events'][number]>();
    const symbolScoreMap = new Map<string, { name: string; score: number }>();

    data.events.forEach((event) => {
      latestByDate.set(event.eventDate, event);
      event.positions.forEach((pos) => {
        const current = symbolScoreMap.get(pos.code);
        if (!current) {
          symbolScoreMap.set(pos.code, { name: pos.name, score: pos.weight });
          return;
        }
        current.score += pos.weight;
      });
    });

    const topSymbols = Array.from(symbolScoreMap.entries())
      .sort((left, right) => right[1].score - left[1].score)
      .slice(0, MAX_STACKED_SYMBOLS)
      .map(([code, meta]) => ({ code, name: meta.name }));
    const topCodeSet = new Set(topSymbols.map((item) => item.code));

    const rows = Array.from(latestByDate.values())
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate))
      .map((event) => {
        const totalAsset = event.totalAsset > 0 ? event.totalAsset : 1;
        const cashWeight = Math.max(0, Math.min(100, (event.cash / totalAsset) * 100));
        const row: PortfolioWeightRow = {
          date: event.eventDate,
          cash: cashWeight,
        };

        let usedWeight = 0;
        event.positions.forEach((pos) => {
          if (!topCodeSet.has(pos.code)) return;
          row[pos.code] = pos.weight;
          usedWeight += pos.weight;
        });

        const otherWeight = Math.max(0, 100 - cashWeight - usedWeight);
        if (otherWeight > 0.05) {
          row.__others = otherWeight;
        }

        return row;
      });

    const hasOthers = rows.some((row) => typeof row.__others === 'number');
    const legendSymbols = hasOthers
      ? [...topSymbols, { code: '__others', name: '기타' }]
      : topSymbols;

    const nextColorMap = getMonochromaticColors(data.events);
    if (hasOthers) {
      nextColorMap.__others = '#cbd5e1';
    }

    return {
      chartData: rows,
      stackedSymbols: legendSymbols,
      colorMap: nextColorMap,
    };
  }, [data]);

  // 선택된 날짜의 이벤트들
  const selectedEvents = useMemo(() => {
    if (!data || !selectedDate) return [];
    return data.events.filter((e) => e.eventDate === selectedDate);
  }, [data, selectedDate]);

  const activeEventIndex = useMemo(() => {
    if (!selectedEvents.length) return null;
    if (selectedEventIndex == null) return selectedEvents.length - 1;
    return Math.min(Math.max(0, selectedEventIndex), selectedEvents.length - 1);
  }, [selectedEventIndex, selectedEvents.length]);

  // 선택된 이벤트의 포지션 정보
  const selectedPositions = useMemo(() => {
    if (activeEventIndex === null || !selectedEvents[activeEventIndex]) return [];
    return selectedEvents[activeEventIndex].positions;
  }, [selectedEvents, activeEventIndex]);

  const selectedEvent = activeEventIndex !== null ? selectedEvents[activeEventIndex] : null;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sm text-zinc-400">
        <Loader2 className="mb-3 animate-spin text-[var(--color-oatmeal-brown)]" size={32} />
        거래 이벤트를 분석하는 중입니다...
      </div>
    );
  }

  if (error) return <div className="py-10 text-center text-sm text-rose-300">{error}</div>;
  if (!data) return null;

  return (
    <div className="space-y-8">
      {/* Portfolio Composition Chart */}
      <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-zinc-900">
            <PieChart size={16} className="text-[#16a34a]" />
            날짜별 자산 구성 추이 (종목별 비중)
          </div>
        </div>

        <div className="mt-4 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              onClick={(state) => {
                if (state && state.activeLabel) {
                  setSelectedDate(String(state.activeLabel));
                  setSelectedEventIndex(null);
                }
              }}
              margin={{ top: 10, right: 30, left: 0, bottom: 20 }}
              style={{ outline: 'none' }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis
                dataKey="date"
                stroke="#a1a1aa"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => val.slice(5)}
              />
              <YAxis
                stroke="#a1a1aa"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(val) => `${Math.round(val)}%`}
                reversed={true}
              />
              <Tooltip
                cursor={{ fill: '#000000', opacity: 0.03 }}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e4e4e7',
                  borderRadius: '12px',
                  fontSize: '11px',
                  color: '#18181b',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                }}
                formatter={(value: number | string | undefined, name: string | undefined) => {
                  if (value == null) return ['', name ?? ''];
                  if (name === 'cash') return [`${Number(value).toFixed(1)}%`, '현금'];
                  return [`${Number(value).toFixed(1)}%`, name];
                }}
              />
              <Bar
                dataKey="cash"
                stackId="a"
                fill="#e4e4e7"
                radius={[0, 0, 0, 0]}
                stroke="none"
                maxBarSize={40}
                isAnimationActive={false}
              />
              {stackedSymbols.map(({ code, name }) => {
                const color = colorMap[code] || '#cbd5e1';
                return (
                  <Bar
                    key={code}
                    dataKey={code}
                    name={name}
                    stackId="a"
                    fill={color}
                    stroke="none"
                    maxBarSize={40}
                    isAnimationActive={false}
                  />
                );
              })}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {selectedDate ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Detailed Events on Selected Date */}
          <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-zinc-200 bg-[var(--color-strategy-surface)] px-6 py-4 text-sm font-bold text-zinc-900">
              <div className="flex items-center gap-2">
                <ArrowRightLeft size={16} className="text-sky-600" />
                {selectedDate} 거래 이벤트
              </div>
              <span className="text-[10px] font-normal text-zinc-400">
                {selectedEvents.length}건의 이벤트
              </span>
            </div>
            <div className="divide-y divide-zinc-200">
              {selectedEvents.map((event, idx) => (
                <div
                  key={idx}
                  className={`flex cursor-pointer items-center justify-between p-6 transition-colors hover:bg-white/30 ${
                    activeEventIndex === idx
                      ? 'border-l-4 border-l-[var(--color-oatmeal-brown)] bg-[var(--color-strategy-surface)]'
                      : ''
                  }`}
                  onClick={() => setSelectedEventIndex(idx)}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                        event.eventType === 'BUY'
                          ? 'bg-emerald-100/50 text-emerald-600'
                          : 'bg-rose-100/50 text-rose-600'
                      }`}
                    >
                      {event.eventType}
                    </span>
                    <div>
                      <div className="text-sm font-bold tracking-tight text-zinc-900">
                        {event.triggerName}
                      </div>
                      <div className="font-mono text-[10px] font-medium text-zinc-400">
                        {event.triggerCode}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black tracking-tight text-zinc-900">
                      {event.totalAsset.toLocaleString()}원
                    </div>
                    <div className="text-[10px] font-bold tracking-tighter text-zinc-400 uppercase opacity-70">
                      Cash: {event.cash.toLocaleString()}원
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed Positions on Selected Date */}
          <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-zinc-200 bg-[var(--color-strategy-surface)] px-4 py-3 text-sm font-bold text-zinc-900">
              <PieChart size={16} className="text-[#16a34a]" />
              {activeEventIndex === selectedEvents.length - 1
                ? '최종'
                : `${selectedEvent?.eventType} 후`}{' '}
              포트폴리오 구성
            </div>
            <div>
              <table className="w-full text-left">
                <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-white">
                  <tr>
                    <th className="px-6 py-4 text-[11px] font-black tracking-widest text-zinc-400 uppercase">
                      Ticker / Asset
                    </th>
                    <th className="px-6 py-4 text-right text-[11px] font-black tracking-widest text-zinc-400 uppercase">
                      Value (KRW)
                    </th>
                    <th className="px-6 py-4 text-right text-[11px] font-black tracking-widest text-zinc-400 uppercase">
                      Target %
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {selectedPositions.map((pos) => (
                    <tr key={pos.code} className="group transition-colors hover:bg-zinc-50">
                      <td className="flex items-center gap-3 px-6 py-4">
                        <div
                          className="h-5 w-5 rounded-lg border border-white shadow-xs"
                          style={{ backgroundColor: colorMap[pos.code] || '#cbd5e1' }}
                        />
                        <div>
                          <div className="text-sm font-bold tracking-tight text-zinc-900 transition-colors group-hover:text-[var(--color-oatmeal-brown)]">
                            {pos.name}
                          </div>
                          <div className="font-mono text-[10px] font-medium text-zinc-400">
                            {pos.code}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="text-sm font-black tracking-tight text-zinc-900">
                          {pos.marketValue.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="font-mono text-sm font-black text-[#16a34a]">
                          {pos.weight.toFixed(1)}%
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-zinc-200 bg-zinc-50/50 font-bold">
                    <td className="flex items-center gap-3 px-6 py-4">
                      <div className="flex h-5 w-5 items-center justify-center rounded-lg border border-white bg-zinc-100 text-zinc-400">
                        <DollarSign size={10} />
                      </div>
                      <span className="text-sm tracking-tight text-zinc-500 italic">
                        현금 (Cash)
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="text-sm font-black tracking-tight text-zinc-400">
                        {selectedEvent?.cash.toLocaleString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="font-mono text-sm font-black text-zinc-400">
                        {selectedEvent
                          ? ((selectedEvent.cash / selectedEvent.totalAsset) * 100).toFixed(1)
                          : '0.0'}
                        %
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-zinc-200 bg-white py-24 text-zinc-400">
          <Calendar size={40} className="mb-3 opacity-20" />
          <p className="text-sm font-bold tracking-tight">
            위 그래프의 막대를 클릭하여 일자별 상세 내역을 확인해 보세요.
          </p>
        </div>
      )}
    </div>
  );
}
