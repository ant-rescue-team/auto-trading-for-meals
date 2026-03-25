'use client';

import React from 'react';
import { Users, Activity } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { getSupplyDemand, SupplyDemandPoint } from '@/domains/market-data/api/marketInsightApi';

interface SupplyDemandTabProps {
  symbolId: number;
}

interface ChartDataPoint {
  date: string;
  foreign: number;
  institution: number;
  individual: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: {
    dataKey: string | number;
    value: number;
  }[];
  label?: string;
}

const getColorClass = (num: number) => {
  if (num > 0) return 'text-positive';
  if (num < 0) return 'text-negative';
  return 'text-gray-500';
};

const formatDateLabel = (rawDate: string): string => {
  if (!rawDate) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    return rawDate.slice(5).replace('-', '/');
  }
  if (/^\d{8}$/.test(rawDate)) {
    return `${rawDate.slice(4, 6)}/${rawDate.slice(6, 8)}`;
  }
  return rawDate;
};

const formatDisplayNumber = (value: number): string => {
  if (value > 0) return `+${value.toLocaleString()}`;
  return value.toLocaleString();
};

const toChartData = (points: SupplyDemandPoint[]): ChartDataPoint[] =>
  points.map((point) => ({
    date: formatDateLabel(point.tradeDate),
    foreign: Number(point.foreignNetQty ?? 0),
    institution: Number(point.institutionNetQty ?? 0),
    individual: Number(point.individualNetQty ?? 0),
  }));

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="min-w-[160px] rounded-lg border border-gray-100 bg-white p-3 text-sm shadow-lg">
        <div className="mb-2 font-medium text-gray-500">{label}</div>
        {payload.map((entry, index: number) => {
          let nameStr = '';

          if (entry.dataKey === 'foreign') {
            nameStr = '외국인';
          } else if (entry.dataKey === 'institution') {
            nameStr = '기관';
          } else {
            nameStr = '개인';
          }

          return (
            <div key={index} className="flex items-center justify-between gap-4 py-0.5">
              <span className="text-gray-500">{nameStr}</span>
              <span className={`font-semibold ${getColorClass(entry.value)}`}>
                {formatDisplayNumber(entry.value)}
              </span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

export default function SupplyDemandTab({ symbolId }: SupplyDemandTabProps) {
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['market-supply-demand', symbolId],
    queryFn: () => getSupplyDemand(symbolId),
    enabled: symbolId > 0,
    staleTime: 60 * 1000,
  });

  const chartData = React.useMemo(() => toChartData(data ?? []), [data]);

  const yAxisBound = React.useMemo(() => {
    if (chartData.length === 0) return 1;
    const maxAbs = Math.max(
      ...chartData.map((row) =>
        Math.max(Math.abs(row.foreign), Math.abs(row.institution), Math.abs(row.individual)),
      ),
    );
    if (!Number.isFinite(maxAbs) || maxAbs <= 0) return 1;
    const rounded = Math.ceil(maxAbs / 1000) * 1000;
    return Math.max(rounded, 1);
  }, [chartData]);

  if (isLoading || isFetching) {
    return <div className="w-full py-8 text-center text-sm text-gray-400">수급 데이터 불러오는 중...</div>;
  }

  if (chartData.length === 0) {
    return <div className="w-full py-8 text-center text-sm text-gray-400">수급 데이터가 없습니다.</div>;
  }

  return (
    <div className="w-full space-y-6 py-4">
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50/50 p-4">
          <div className="flex items-center gap-2">
            <span className="text-gray-500">
              <Users size={18} />
            </span>
            <h3 className="font-semibold text-gray-800">투자자별 순매수 수량</h3>
          </div>
          <span className="text-xs font-medium text-gray-400">단위: 주</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50 text-gray-500">
                <th className="px-4 py-3 text-left font-medium">일자</th>
                <th className="px-4 py-3 font-medium">외국인</th>
                <th className="px-4 py-3 font-medium">기관</th>
                <th className="px-4 py-3 font-medium">개인</th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((row) => (
                <tr
                  key={row.date}
                  className="border-b border-gray-50 transition-colors last:border-0 hover:bg-gray-50/50"
                >
                  <td className="px-4 py-3 text-left font-medium text-gray-800">{row.date}</td>
                  <td className={`px-4 py-3 font-medium ${getColorClass(row.foreign)}`}>
                    {formatDisplayNumber(row.foreign)}
                  </td>
                  <td className={`px-4 py-3 font-medium ${getColorClass(row.institution)}`}>
                    {formatDisplayNumber(row.institution)}
                  </td>
                  <td className={`px-4 py-3 font-medium ${getColorClass(row.individual)}`}>
                    {formatDisplayNumber(row.individual)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/50 p-4">
          <span className="text-gray-500">
            <Activity size={18} />
          </span>
          <h3 className="font-semibold text-gray-800">수급 추이</h3>
        </div>
        <div className="p-4">
          <div className="mt-2 h-[280px] w-full [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none [&_*]:focus:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                style={{ outline: 'none' }}
                tabIndex={-1}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  domain={[-yAxisBound, yAxisBound]}
                />
                <RechartsTooltip
                  content={<CustomTooltip />}
                  cursor={{ fill: 'transparent' }}
                />

                <ReferenceLine y={0} stroke="#E5E7EB" />

                <Bar
                  dataKey="foreign"
                  barSize={16}
                  fill="#68b482"
                  radius={[2, 2, 2, 2]}
                  isAnimationActive={true}
                />

                <Line
                  type="monotone"
                  dataKey="individual"
                  stroke="#7c6add"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 4, fill: 'white', stroke: '#7c6add', strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={true}
                />

                <Line
                  type="monotone"
                  dataKey="institution"
                  stroke="#e27c1d"
                  strokeWidth={2}
                  dot={{ r: 4, fill: 'white', stroke: '#e27c1d', strokeWidth: 2 }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={true}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
