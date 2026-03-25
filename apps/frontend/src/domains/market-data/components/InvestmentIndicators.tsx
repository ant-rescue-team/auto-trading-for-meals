'use client';

import React from 'react';
import { ChartPie, DollarSign, Wallet } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import LabelTooltip from '@/components/ui/LabelTooltip';
import FinancialTooltipCard from '@/components/ui/FinancialTooltipCard';
import {
  getInvestmentIndicators,
  InvestmentIndicatorYear,
} from '@/domains/market-data/api/marketInsightApi';

interface IndicatorRow {
  label: string;
  tooltip?: React.ReactNode;
  values: string[];
}

interface TableColumn {
  key: string;
  label: string;
}

type ColumnPlan =
  | {
      kind: 'year';
      key: string;
      label: string;
      year: InvestmentIndicatorYear;
    }
  | {
      kind: 'yoy';
      key: string;
      label: string;
      current?: InvestmentIndicatorYear;
      previous?: InvestmentIndicatorYear;
    };

interface InvestmentIndicatorsProps {
  symbolId: number;
}

const numberFormatter = new Intl.NumberFormat('ko-KR');

const toNumber = (value: number | string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Number(value.toString().replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

const formatInteger = (value: number | string | null | undefined): string => {
  const numeric = toNumber(value);
  if (numeric === null) return '-';
  return numberFormatter.format(Math.round(numeric));
};

const formatDecimal = (
  value: number | string | null | undefined,
  fractionDigits = 2,
): string => {
  const numeric = toNumber(value);
  if (numeric === null) return '-';
  return numeric.toFixed(fractionDigits);
};

const formatPercent = (
  value: number | string | null | undefined,
  fractionDigits = 2,
): string => {
  const numeric = toNumber(value);
  if (numeric === null) return '-';
  return numeric.toFixed(fractionDigits);
};

const formatYoY = (
  current: number | string | null | undefined,
  previous: number | string | null | undefined,
): string => {
  const currentNumber = toNumber(current);
  const previousNumber = toNumber(previous);
  if (currentNumber === null || previousNumber === null || previousNumber === 0) {
    return '-';
  }

  const yoy = ((currentNumber - previousNumber) / Math.abs(previousNumber)) * 100;
  const sign = yoy > 0 ? '+' : '';
  return `${sign}${yoy.toFixed(2)}%`;
};

const buildColumnPlan = (years: InvestmentIndicatorYear[]): ColumnPlan[] => {
  const actualYears = years.filter((year) => !year.isEstimate);
  const estimateYears = years.filter((year) => year.isEstimate);

  const columns: ColumnPlan[] = actualYears.map((year) => ({
    kind: 'year',
    key: `year-${year.fiscalYear}`,
    label: `${year.fiscalYear}`,
    year,
  }));

  if (actualYears.length > 0) {
    const latestActual = actualYears[actualYears.length - 1];
    const previousActual = actualYears.length >= 2 ? actualYears[actualYears.length - 2] : undefined;
    columns.push({
      kind: 'yoy',
      key: 'yoy-actual',
      label: 'YoY',
      current: latestActual,
      previous: previousActual,
    });
  }

  let previous = actualYears.length > 0 ? actualYears[actualYears.length - 1] : undefined;
  estimateYears.forEach((estimate, index) => {
    columns.push({
      kind: 'year',
      key: `year-${estimate.fiscalYear}-e-${index}`,
      label: `${estimate.fiscalYear}E`,
      year: estimate,
    });
    columns.push({
      kind: 'yoy',
      key: `yoy-estimate-${estimate.fiscalYear}-${index}`,
      label: 'YoY',
      current: estimate,
      previous,
    });
    previous = estimate;
  });

  return columns;
};

const buildValuesByColumnPlan = (
  columnPlan: ColumnPlan[],
  valueGetter: (year: InvestmentIndicatorYear) => number | string | null | undefined,
  valueFormatter: (value: number | string | null | undefined) => string,
): string[] =>
  columnPlan.map((column) => {
    if (column.kind === 'year') {
      return valueFormatter(valueGetter(column.year));
    }

    return formatYoY(
      column.current ? valueGetter(column.current) : null,
      column.previous ? valueGetter(column.previous) : null,
    );
  });

function IndicatorTable({
  title,
  icon,
  columns,
  data,
}: {
  title: string;
  icon: React.ReactNode;
  columns: TableColumn[];
  data: IndicatorRow[];
}) {
  return (
    <div className="mb-6 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/50 p-4">
        <span className="text-gray-500">{icon}</span>
        <h3 className="font-semibold text-gray-800">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm whitespace-nowrap">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50 text-gray-500">
              <th className="w-[150px] px-4 py-3 text-left font-medium">항목</th>
              {columns.map((column) => (
                <th key={column.key} className="px-4 py-3 font-medium">
                  {column.label}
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
                  <td key={`${row.label}-${columns[idx]?.key ?? idx}`} className="px-4 py-3 text-gray-800">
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

const buildPerShareRows = (columnPlan: ColumnPlan[]): IndicatorRow[] => [
  {
    label: 'EPS (원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주당순이익 (EPS)',
          desc: '기업의 순이익을 발행 주식 수로 나눈 값으로, 주당 벌어들이는 이익을 나타냅니다.',
          formula: 'EPS = 당기순이익 / 발행주식수',
          interpretation: '높을수록 수익성이 좋음. 전년 대비 증가 추세가 긍정적.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.eps, formatInteger),
  },
  {
    label: 'BPS (원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주당순자산 (BPS)',
          desc: '기업의 순자산(자본총계)을 발행 주식 수로 나눈 값으로, 주당 순자산가치를 나타냅니다.',
          formula: 'BPS = 자본총계 / 발행주식수',
          interpretation: '현재 주가 대비 BPS가 높으면 저평가 가능성.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.bps, formatInteger),
  },
  {
    label: 'SPS (원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주당매출액 (SPS)',
          desc: '기업의 총매출액을 발행 주식 수로 나눈 값으로, 주당 매출 규모를 나타냅니다.',
          formula: 'SPS = 매출액 / 발행주식수',
          interpretation: '매출 성장세를 주당 기준으로 파악할 수 있음.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.sps, formatInteger),
  },
];

const buildValuationRows = (columnPlan: ColumnPlan[]): IndicatorRow[] => [
  {
    label: 'PER (배)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주가수익비율 (PER)',
          desc: '주가를 주당순이익(EPS)으로 나눈 비율로, 투자금 회수에 걸리는 기간을 의미합니다.',
          formula: 'PER = 주가 / EPS',
          interpretation: '낮을수록 저평가. 동종업계 평균과 비교하여 판단.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.per, formatDecimal),
  },
  {
    label: 'PBR (배)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주가순자산비율 (PBR)',
          desc: '주가를 주당순자산(BPS)으로 나눈 비율로, 순자산 대비 주가 수준을 나타냅니다.',
          formula: 'PBR = 주가 / BPS',
          interpretation: '1 미만이면 순자산 대비 저평가. 업종별 차이 큼.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.pbr, formatDecimal),
  },
  {
    label: 'PSR (배)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주가매출비율 (PSR)',
          desc: '주가를 주당매출액(SPS)으로 나눈 비율로, 매출 대비 주가 수준을 평가합니다.',
          formula: 'PSR = 주가 / SPS',
          interpretation: '적자 기업 평가 시 유용. 낮을수록 저평가.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.psr, formatDecimal),
  },
];

const buildDividendRows = (columnPlan: ColumnPlan[]): IndicatorRow[] => [
  {
    label: 'DPS (원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주당배당금 (DPS)',
          desc: '주주에게 지급되는 1주당 배당금액입니다.',
          formula: 'DPS = 총배당금 / 발행주식수',
          interpretation: '꾸준한 증가 추세가 주주환원에 긍정적.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.dps, formatInteger),
  },
  {
    label: '배당수익률 (%)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '배당수익률',
          desc: '현재 주가 대비 1주당 배당금의 비율로, 배당 투자 수익률을 나타냅니다.',
          formula: '배당수익률 = DPS / 주가 x 100',
          interpretation: '시중금리 대비 높을수록 배당 매력 큼.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.dividendYieldPct, formatPercent),
  },
  {
    label: '배당성향 (%)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '배당성향',
          desc: '당기순이익 중 배당금으로 지급하는 비율로, 기업의 이익 배분 정책을 보여줍니다.',
          formula: '배당성향 = DPS / EPS x 100',
          interpretation: '30~50%가 적정 수준. 너무 높으면 재투자 여력 부족 우려.',
        }}
      />
    ),
    values: buildValuesByColumnPlan(columnPlan, (year) => year.payoutRatioPct, formatPercent),
  },
];

export default function InvestmentIndicators({ symbolId }: InvestmentIndicatorsProps) {
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['market-investment-indicators', symbolId],
    queryFn: () => getInvestmentIndicators(symbolId),
    enabled: symbolId > 0,
    staleTime: 5 * 60 * 1000,
  });

  const years = React.useMemo(() => {
    const rows = data?.years ?? [];
    return [...rows].sort((a, b) => a.fiscalYear - b.fiscalYear);
  }, [data]);

  const columnPlan = React.useMemo(() => buildColumnPlan(years), [years]);
  const columns = React.useMemo(
    () => columnPlan.map((column) => ({ key: column.key, label: column.label })),
    [columnPlan],
  );

  if (isLoading || isFetching) {
    return <div className="w-full py-8 text-center text-sm text-gray-400">투자지표 불러오는 중...</div>;
  }

  if (years.length === 0) {
    return <div className="w-full py-8 text-center text-sm text-gray-400">투자지표 데이터가 없습니다.</div>;
  }

  return (
    <div className="w-full space-y-4 py-4">
      <IndicatorTable
        title="주당지표 (Per-Share)"
        icon={<DollarSign size={18} />}
        columns={columns}
        data={buildPerShareRows(columnPlan)}
      />
      <IndicatorTable
        title="밸류에이션 (Valuation)"
        icon={<ChartPie size={18} />}
        columns={columns}
        data={buildValuationRows(columnPlan)}
      />
      <IndicatorTable
        title="배당 (Dividend)"
        icon={<Wallet size={18} />}
        columns={columns}
        data={buildDividendRows(columnPlan)}
      />
    </div>
  );
}
