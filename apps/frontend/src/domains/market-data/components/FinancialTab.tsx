import React from 'react';
import { BookOpen, TrendingUp } from 'lucide-react';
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

// --- Types ---
export interface FinancialRow {
    label: string;
    tooltip?: React.ReactNode;
    values: string[];
}

// --- Mock Data ---

const MOCK_YEARS = ['2021', '2022', '2023', '2024E'];

const FINANCIAL_SUMMARY_DATA: FinancialRow[] = [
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
        values: ['279.6', '302.2', '258.9', '285.0'],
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
        values: ['51.6', '43.4', '6.5', '35.2'],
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
        values: ['39.9', '55.6', '15.5', '32.8'],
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
        values: ['18.5', '14.4', '2.5', '12.4'],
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
        values: ['12.5', '16.2', '3.8', '10.5'],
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
        values: ['39.8', '36.5', '34.2', '32.8'],
    },
];

const CHART_DATA = [
    { year: '2019', revenue: 220.0, profit: 27.8 }, // Estimated backwards based on image shapes
    { year: '2020', revenue: 236.8, profit: 35.9 }, // From the tooltip in the user's image
    { year: '2021', revenue: 279.6, profit: 51.6 },
    { year: '2022', revenue: 302.2, profit: 43.4 },
    { year: '2023', revenue: 258.9, profit: 6.5 },
    { year: '2024E', revenue: 285.0, profit: 35.2 },
];

// --- Custom Tooltip Component for Chart ---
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

const CustomChartTooltip = ({ active, payload, label }: ChartTooltipProps) => {
    if (active && payload && payload.length) {
        return (
            <div className="rounded-lg border border-gray-100 bg-white p-3 shadow-lg w-32">
                <p className="mb-2 text-sm font-medium text-gray-600 border-b border-gray-100 pb-2">{label}</p>
                {payload.map((entry, index) => {
                    const numericValue = typeof entry.value === 'number'
                        ? entry.value
                        : Number(entry.value);

                    return (
                        <div key={index} className="flex justify-between items-center py-1">
                            <span className="text-xs text-gray-500">{entry.name}</span>
                            <span className={`text-xs font-semibold`} style={{ color: entry.color }}>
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

// --- Helper component for tables ---

function FinancialTable({
    title,
    icon,
    data,
}: {
    title: string;
    icon: React.ReactNode;
    data: FinancialRow[];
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
                                <th key={idx} className="px-4 py-3 font-medium">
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
                                {row.values.map((val, valIdx) => (
                                    <td key={valIdx} className="px-4 py-3 text-gray-800">
                                        {val}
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

// --- Main Component ---

export default function FinancialTab() {
    return (
        <div className="w-full space-y-4 py-4">
            <FinancialTable
                title="주요 재무 요약"
                icon={<BookOpen size={18} />}
                data={FINANCIAL_SUMMARY_DATA}
            />

            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-gray-200 p-4">
                    <span className="text-gray-500"><TrendingUp size={18} /></span>
                    <h3 className="font-semibold text-gray-800">매출/영업이익 추이</h3>
                </div>
                <div className="p-4 h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                            data={CHART_DATA}
                            margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                        >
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
                                domain={[0, 400]}
                                ticks={[0, 80, 160, 240, 320]}
                                dx={-10}
                            />
                            <YAxis yAxisId="right" orientation="right" hide domain={[0, 100]} />
                            <Tooltip
                                content={<CustomChartTooltip />}
                                cursor={{ fill: 'transparent', stroke: '#E5E7EB', strokeWidth: 1, strokeDasharray: '3 3' }}
                            />

                            <Bar
                                yAxisId="left"
                                dataKey="revenue"
                                name="revenue"
                                fill="#82CAAD"
                                barSize={30}
                                radius={[4, 4, 0, 0]}
                            />
                            <Line
                                yAxisId="left"
                                type="monotone"
                                dataKey="profit"
                                name="profit"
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
