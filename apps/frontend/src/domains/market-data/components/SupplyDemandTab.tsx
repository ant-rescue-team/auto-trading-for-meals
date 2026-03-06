import React from 'react';
import { Users, Activity } from 'lucide-react';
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

// --- Mock Data ---
interface SupplyDemandData {
    date: string;
    foreign: number;
    institution: number;
    individual: number;
}

const MOCK_DATA: SupplyDemandData[] = [
    { date: '02/21', foreign: 1250, institution: -890, individual: -360 },
    { date: '02/24', foreign: -2340, institution: 1560, individual: 780 },
    { date: '02/25', foreign: 3120, institution: -1800, individual: -1320 },
    { date: '02/26', foreign: -560, institution: 2340, individual: -1780 },
    { date: '02/27', foreign: 1890, institution: -450, individual: -1440 },
];

const getColorClass = (num: number) => {
    if (num > 0) return 'text-positive';
    if (num < 0) return 'text-negative';
    return 'text-gray-500';
};

interface CustomTooltipProps {
    active?: boolean;
    payload?: {
        dataKey: string | number;
        value: number;
    }[];
    label?: string;
}

// Chart Custom Tooltip
const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white p-3 border border-gray-100 shadow-lg rounded-lg text-sm min-w-[140px]">
                <div className="text-gray-500 mb-2 font-medium">{label}</div>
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
                        <div key={index} className="flex justify-between items-center py-0.5 gap-4">
                            <span className="text-gray-500">{nameStr}</span>
                            <span className={`font-semibold ${getColorClass(entry.value)}`}>
                                {entry.dataKey !== 'foreign' ? entry.value.toFixed(2) : entry.value.toLocaleString()}
                            </span>
                        </div>
                    );
                })}
            </div>
        );
    }
    return null;
};

export default function SupplyDemandTab() {
    const formatNumber = (num: number) => {
        if (num > 0) return `+${num.toLocaleString()}`;
        return num.toLocaleString();
    };

    return (
        <div className="w-full space-y-6 py-4">
            {/* 1. 투자자별 매매동향 Table */}
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
                <div className="flex justify-between items-center border-b border-gray-100 bg-gray-50/50 p-4">
                    <div className="flex items-center gap-2">
                        <span className="text-gray-500"><Users size={18} /></span>
                        <h3 className="font-semibold text-gray-800">투자자별 매매동향</h3>
                    </div>
                    <span className="text-xs text-gray-400 font-medium">단위: 억원</span>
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
                            {MOCK_DATA.map((row) => (
                                <tr
                                    key={row.date}
                                    className="border-b border-gray-50 transition-colors last:border-0 hover:bg-gray-50/50"
                                >
                                    <td className="px-4 py-3 text-left font-medium text-gray-800">{row.date}</td>
                                    <td className={`px-4 py-3 font-medium ${getColorClass(row.foreign)}`}>
                                        {formatNumber(row.foreign)}
                                    </td>
                                    <td className={`px-4 py-3 font-medium ${getColorClass(row.institution)}`}>
                                        {formatNumber(row.institution)}
                                    </td>
                                    <td className={`px-4 py-3 font-medium ${getColorClass(row.individual)}`}>
                                        {formatNumber(row.individual)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 2. 수급 추이 Chart */}
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/50 p-4">
                    <span className="text-gray-500"><Activity size={18} /></span>
                    <h3 className="font-semibold text-gray-800">수급 추이</h3>
                </div>
                <div className="p-4">
                    <div className="h-[280px] w-full mt-2 [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none [&_*]:focus:outline-none">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart
                                data={MOCK_DATA}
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
                                    domain={[-4000, 4000]}
                                    ticks={[-4000, -2000, 0, 2000, 4000]}
                                />
                                <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />

                                <ReferenceLine y={0} stroke="#E5E7EB" />

                                {/* 외국인 - 막대 (녹색) */}
                                <Bar
                                    dataKey="foreign"
                                    barSize={16}
                                    fill="#68b482"
                                    radius={[2, 2, 2, 2]}
                                    isAnimationActive={true}
                                />

                                {/* 개인 - 점선 (보라색) */}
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

                                {/* 기관 - 실선 (주황색) */}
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
