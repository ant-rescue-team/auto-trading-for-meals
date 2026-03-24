import React from 'react';
import { Loader2, TrendingUp } from 'lucide-react';
import {
  ComposedChart,
  Line,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { StrategyBacktestReturnsResult } from '@/domains/strategy/api/strategyBacktestApi';

type BacktestReturnsChartProps = {
  loading: boolean;
  error: string | null;
  data: StrategyBacktestReturnsResult | null;
};

export function BacktestReturnsChart({ loading, error, data }: BacktestReturnsChartProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sm text-zinc-400">
        <Loader2 className="mb-3 animate-spin text-[var(--color-oatmeal-brown)]" size={32} />
        수익률 데이터를 분석하는 중입니다...
      </div>
    );
  }

  if (error) return <div className="py-10 text-center text-sm text-rose-300">{error}</div>;
  if (!data) return null;

  return (
    <div className="h-[calc(90vh-290px)] max-h-[500px] min-h-[320px] w-full rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-900">
          <TrendingUp size={16} className="text-[#16a34a]" />
          상세 수익률 및 지수 비교 분석
        </div>
      </div>
      <ResponsiveContainer width="100%" height="88%">
        <ComposedChart data={data.returns} style={{ outline: 'none' }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="#a1a1aa"
            fontSize={10}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val) => val.slice(2)} // YY-MM-DD
            minTickGap={30}
          />
          <YAxis
            yAxisId="left"
            stroke="#a1a1aa"
            fontSize={10}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val) => `${val}%`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              borderColor: '#e4e4e7',
              borderRadius: '12px',
              fontSize: '11px',
              color: '#18181b',
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            }}
            itemStyle={{ padding: '0px 0' }}
            labelStyle={{ fontWeight: 'bold', marginBottom: '4px', color: '#71717a' }}
            formatter={(value: number | string | undefined, name: string | undefined) => {
              const label = name ?? '';
              if (value == null) return ['0.00%', label];
              return [`${Number(value).toFixed(2)}%`, label];
            }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={36}
            iconType="circle"
            wrapperStyle={{ fontSize: '11px', paddingBottom: '10px' }}
          />

          <Bar yAxisId="left" dataKey="periodRt" name="전달 대비 수익" radius={[2, 2, 0, 0]}>
            {data.returns.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.periodRt >= 0 ? '#94a3b8' : '#fca5a5'}
                opacity={0.8}
              />
            ))}
          </Bar>

          <Line
            yAxisId="left"
            type="monotone"
            dataKey="rt"
            name="시작 대비 수익"
            stroke="#f43f5e"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="kospi"
            name="KOSPI"
            stroke="#3b82f6"
            strokeWidth={1}
            dot={false}
          />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="kosdaq"
            name="KOSDAQ"
            stroke="#f59e0b"
            strokeWidth={1}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
