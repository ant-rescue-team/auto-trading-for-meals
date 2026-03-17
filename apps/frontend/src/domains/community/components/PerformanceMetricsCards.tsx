import React from 'react';

export default function PerformanceMetricsCards() {
  return (
    <div className="my-6 grid grid-cols-3 gap-4">
      {/* ROI */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#fee2e2] bg-[#fee2e2]/40 p-4">
        <span className="text-[13px] font-bold text-zinc-500">수익률</span>
        <span className="text-xl font-bold text-[#ef4444]">+18.5%</span>
      </div>

      {/* MDD */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#e0f2fe] bg-[#e0f2fe]/40 p-4">
        <span className="text-[13px] font-bold text-zinc-500">최대낙폭</span>
        <span className="text-xl font-bold text-[#0284c7]">-5.2%</span>
      </div>

      {/* Win Rate */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#dcfce7] bg-[#dcfce7]/40 p-4">
        <span className="text-[13px] font-bold text-zinc-500">승률</span>
        <span className="text-xl font-bold text-[#16a34a]">65%</span>
      </div>
    </div>
  );
}
