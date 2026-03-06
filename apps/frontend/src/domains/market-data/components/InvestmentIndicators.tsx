import React from 'react';
import { ChartPie, DollarSign, Wallet } from 'lucide-react';
import LabelTooltip from '@/components/ui/LabelTooltip';
import FinancialTooltipCard from '@/components/ui/FinancialTooltipCard';

// --- Types ---
export interface IndicatorRow {
  label: string;
  tooltip?: React.ReactNode;
  values: string[];
}

// --- Mock Data ---

const MOCK_YEARS = ['2021', '2022', '2023', '2024', '2025', 'YoY', '2026E', 'YoY'];

const PER_SHARE_DATA: IndicatorRow[] = [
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
    values: ['5,616', '16,136', '7,462', '2,712', '8,541', '+214.9%', '9,120', '+6.8%'],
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
    values: ['38,400', '40,003', '49,928', '60,003', '51,400', '-14.3%', '55,800', '+8.6%'],
  },
  {
    label: 'CPS (원)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주당현금흐름 (CPS)',
          desc: '기업의 영업활동 현금흐름을 발행 주식 수로 나눈 값입니다.',
          formula: 'CPS = 영업현금흐름 / 발행주식수',
          interpretation: 'EPS보다 회계 조작에 덜 민감한 수익성 지표.',
        }}
      />
    ),
    values: ['6,170', '6,993', '7,430', '3,640', '8,428', '+131.5%', '9,200', '+9.2%'],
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
    values: ['21,690', '24,240', '27,740', '9,710', '18,310', '+88.6%', '19,850', '+8.4%'],
  },
];

const VALUATION_DATA: IndicatorRow[] = [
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
    values: ['25.20', '27.91', '34.11', '34.44', '13.59', '-60.5%', '11.80', '-13.2%'],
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
    values: ['36.84', '42.84', '51.02', '45.32', '19.67', '-56.6%', '16.50', '-16.1%'],
  },
  {
    label: 'PCR (배)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: '주가현금흐름비율 (PCR)',
          desc: '주가를 주당현금흐름(CPS)으로 나눈 비율입니다.',
          formula: 'PCR = 주가 / CPS',
          interpretation: 'PER과 유사하나 현금흐름 기반으로 더 보수적인 평가.',
        }}
      />
    ),
    values: ['22.94', '24.49', '34.27', '29.94', '15.38', '-48.7%', '12.40', '-19.4%'],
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
    values: ['6.52', '7.06', '9.18', '9.31', '3.83', '-58.9%', '3.50', '-8.6%'],
  },
  {
    label: 'EV/EBITDA (배)',
    tooltip: (
      <FinancialTooltipCard
        data={{
          title: 'EV/EBITDA',
          desc: '기업가치(EV)를 상각전영업이익(EBITDA)으로 나눈 비율로, 기업의 수익 창출 능력 대비 가치를 평가합니다.',
          formula: 'EV/EBITDA = (시총+순차입금) / EBITDA',
          interpretation: '국제 비교에 유용. 낮을수록 저평가.',
        }}
      />
    ),
    values: ['13.80', '15.42', '19.83', '22.10', '8.92', '-59.6%', '7.65', '-14.2%'],
  },
];

const DIVIDEND_DATA: IndicatorRow[] = [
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
    values: ['850', '940', '1,020', '260', '1,444', '+455.4%', '1,500', '+3.9%'],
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
    values: ['0.60', '0.55', '0.40', '0.10', '1.24', '+1.14%p', '1.35', '+0.11%p'],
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
    values: ['14.99', '15.26', '13.61', '9.11', '16.91', '+7.80%p', '16.45', '-0.46%p'],
  },
];

// --- Helper component for tables ---

function IndicatorTable({
  title,
  icon,
  data,
}: {
  title: string;
  icon: React.ReactNode;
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
              {MOCK_YEARS.map((year, idx) => (
                <th
                  key={idx}
                  className={`px-4 py-3 font-medium ${year === 'YoY' ? 'text-xs text-gray-400' : ''}`}
                >
                  {year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className="border-b border-gray-50 transition-colors last:border-0 hover:bg-gray-50/50"
              >
                <td className="px-4 py-3 text-left font-medium text-gray-700">
                  {row.tooltip ? (
                    <LabelTooltip label={row.label} tooltipContent={row.tooltip} />
                  ) : (
                    row.label
                  )}
                </td>
                {row.values.map((val, valIdx) => {
                  const isYoY = MOCK_YEARS[valIdx] === 'YoY';
                  let textColorClass = 'text-gray-800';
                  if (isYoY) {
                    if (val.startsWith('+')) textColorClass = 'text-positive';
                    else if (val.startsWith('-')) textColorClass = 'text-negative';
                    else textColorClass = 'text-gray-500';
                  }
                  return (
                    <td
                      key={valIdx}
                      className={`px-4 py-3 ${textColorClass} ${isYoY ? 'font-medium' : ''}`}
                    >
                      {val}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Main Component ---

export default function InvestmentIndicators() {
  return (
    <div className="w-full space-y-4 py-4">
      <IndicatorTable
        title="주당지표 (Per-Share)"
        icon={<DollarSign size={18} />}
        data={PER_SHARE_DATA}
      />
      <IndicatorTable
        title="밸류에이션 (Valuation)"
        icon={<ChartPie size={18} />}
        data={VALUATION_DATA}
      />
      <IndicatorTable title="배당 (Dividend)" icon={<Wallet size={18} />} data={DIVIDEND_DATA} />
    </div>
  );
}
