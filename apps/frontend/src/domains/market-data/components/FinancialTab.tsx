'use client';

import React from 'react';
import { BookOpen, TrendingUp } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import LabelTooltip from '@/components/ui/LabelTooltip';
import FinancialTooltipCard from '@/components/ui/FinancialTooltipCard';
import { FinancialSummaryYear, getFinancialSummary } from '@/domains/market-data/api/marketInsightApi';

interface FinancialRow {
  label: string;
  tooltip?: React.ReactNode;
  values: string[];
}

interface FinancialTabProps {
  symbolId: number;
}

interface ChartDataPoint {
  year: string;
  revenue: number;
  profit: number;
}

type ChartTooltipEntry = {
  name?: string;
  value?: number | string;
  color?: string;
};

interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipEntry[];
  label?: string;
}

const toNumber = (value: number | string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Number(value.toString().replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

const toTrillion = (value: number | string | null | undefined): number | null => {
  const numeric = toNumber(value);
  if (numeric === null) return null;
  return numeric / 1_000_000_000_000;
};

const formatTrillion = (value: number | string | null | undefined): string => {
  const trillion = toTrillion(value);
  if (trillion === null) return '-';
  return trillion.toFixed(1);
};

const formatPercent = (value: number | string | null | undefined): string => {
  const numeric = toNumber(value);
  if (numeric === null) return '-';
  return numeric.toFixed(1);
};

const makeColumns = (years: FinancialSummaryYear[]): string[] =>
  years.map((year) => `${year.fiscalYear}`);

const makeRows = (years: FinancialSummaryYear[]): FinancialRow[] => [
  {
    label: '매출액 (조원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '매출액',
          desc: '기업이 주된 영업활동으로 벌어들인 총수익입니다.',
          interpretation: '성장성의 가장 기본적인 지표.',
        }}
      />
    ),
    values: years.map((year) => formatTrillion(year.revenue)),
  },
  {
    label: '영업이익 (조원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '영업이익',
          desc: '매출액에서 매출원가와 판관비를 차감한 금액으로, 본업의 수익성을 나타냅니다.',
          formula: '영업이익 = 매출액 - 매출원가 - 판관비',
          interpretation: '양(+)이면 본업에서 이익 창출 중.',
        }}
      />
    ),
    values: years.map((year) => formatTrillion(year.operatingIncome)),
  },
  {
    label: '당기순이익 (조원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '당기순이익',
          desc: '모든 수익에서 모든 비용을 차감한 최종 이익입니다.',
          interpretation: '최종 수익성 지표. EPS 산출의 기초.',
        }}
      />
    ),
    values: years.map((year) => formatTrillion(year.netIncome)),
  },
  {
    label: '영업이익률 (%)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '영업이익률',
          desc: '매출액 대비 영업이익의 비율로, 기업의 원가 관리 능력을 평가합니다.',
          formula: '영업이익률 = 영업이익 / 매출액 x 100',
          interpretation: '업종 평균 대비 높을수록 경쟁력 우수.',
        }}
      />
    ),
    values: years.map((year) => formatPercent(year.operatingMarginPct)),
  },
  {
    label: 'ROE (%)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '자기자본이익률 (ROE)',
          desc: '자기자본 대비 당기순이익의 비율로, 주주 자본의 수익 효율을 나타냅니다.',
          formula: 'ROE = 당기순이익 / 자기자본 x 100',
          interpretation: '높을수록 자본 효율이 좋음. 10% 이상이면 양호.',
        }}
      />
    ),
    values: years.map((year) => formatPercent(year.roePct)),
  },
  {
    label: '부채비율 (%)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '부채비율',
          desc: '자기자본 대비 총부채의 비율로, 기업의 재무 안정성을 평가합니다.',
          formula: '부채비율 = 총부채 / 자기자본 x 100',
          interpretation: '낮을수록 재무 안정적. 200% 이하 권장.',
        }}
      />
    ),
    values: years.map((year) => formatPercent(year.debtRatioPct)),
  },
];

const makeChartData = (years: FinancialSummaryYear[]): ChartDataPoint[] =>
  years.map((year) => ({
    year: `${year.fiscalYear}`,
    revenue: toTrillion(year.revenue) ?? 0,
    profit: toTrillion(year.operatingIncome) ?? 0,
  }));

const CustomChartTooltip = ({ active, payload, label }: ChartTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="w-36 rounded-lg border border-gray-100 bg-white p-3 shadow-lg">
        <p className="mb-2 border-b border-gray-100 pb-2 text-sm font-medium text-gray-600">{label}</p>
        {payload.map((entry, index) => {
          const numericValue = typeof entry.value === 'number' ? entry.value : Number(entry.value);

          return (
            <div key={index} className="flex items-center justify-between py-1">
              <span className="text-xs text-gray-500">{entry.name}</span>
              <span className="text-xs font-semibold" style={{ color: entry.color }}>
                {Number.isFinite(numericValue) ? numericValue.toFixed(2) : '-'}
              </span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

function FinancialTable({
  title,
  icon,
  columns,
  data,
}: {
  title: string;
  icon: React.ReactNode;
  columns: string[];
  data: FinancialRow[];
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/50 px-4 py-3.5">
        <span className="text-gray-400">{icon}</span>
        <h3 className="text-xs font-black tracking-tight text-gray-700">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-right text-[11px]">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50 text-gray-500">
              <th className="w-[150px] px-4 py-3 text-left font-medium">항목</th>
              {columns.map((column) => (
                <th key={column} className="px-4 py-3 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr
                key={row.label}
                className="border-b border-gray-50 transition-colors last:border-0 hover:bg-gray-50/50"
              >
                <td className="px-4 py-3 text-left font-medium text-gray-700">
                  {row.tooltip ? (
                    <LabelTooltip label={row.label} tooltipContent={row.tooltip} />
                  ) : (
                    row.label
                  )}
                </td>
                {row.values.map((value, idx) => (
                  <td key={`${row.label}-${columns[idx] ?? idx}`} className="px-4 py-3 text-gray-800">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function FinancialTab({ symbolId }: FinancialTabProps) {
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['market-financial-summary', symbolId],
    queryFn: () => getFinancialSummary(symbolId),
    enabled: symbolId > 0,
    staleTime: 5 * 60 * 1000,
  });

  const years = React.useMemo(() => {
    const rows = data?.years ?? [];
    return [...rows].sort((a, b) => a.fiscalYear - b.fiscalYear);
  }, [data]);

  if (isLoading || isFetching) {
    return <div className="w-full py-8 text-center text-sm text-gray-400">재무 데이터 불러오는 중...</div>;
  }

  if (years.length === 0) {
    return <div className="w-full py-8 text-center text-sm text-gray-400">재무 데이터가 없습니다.</div>;
  }

  const columns = makeColumns(years);
  const rows = makeRows(years);
  const chartData = makeChartData(years);

  return (
    <div className="w-full space-y-6">
      <FinancialTable title="주요 재무 요약" icon={<BookOpen size={14} />} columns={columns} data={rows} />

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-gray-50/50 px-4 py-3.5">
          <span className="text-gray-400">
            <TrendingUp size={14} />
          </span>
          <h3 className="text-xs font-black tracking-tight text-gray-700">매출/영업이익 추이</h3>
        </div>
        <div className="h-[240px] p-4">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis
                dataKey="year"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 12 }}
                dy={10}
              />
              <YAxis
                yAxisId="left"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 12 }}
                dx={-10}
              />
              <YAxis yAxisId="right" orientation="right" hide />
              <Tooltip
                content={<CustomChartTooltip />}
                cursor={{
                  fill: 'transparent',
                  stroke: '#E5E7EB',
                  strokeWidth: 1,
                  strokeDasharray: '3 3',
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="revenue"
                name="매출"
                fill="#82CAAD"
                barSize={30}
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="profit"
                name="영업이익"
                stroke="#FF7300"
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, fill: '#FFFFFF', stroke: '#FF7300' }}
                activeDot={{ r: 6, fill: '#FF7300', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
