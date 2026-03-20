import React from 'react';
import { TrendingUp, TrendingDown, Zap } from 'lucide-react';
import type { PortfolioCertification } from '../types/community';

interface Props {
  certification?: PortfolioCertification | null;
}

export default function PerformanceMetricsCards({ certification }: Props) {
  if (!certification) return null;

  return (
    <div className="mt-1 flex items-center gap-2">
      <span className="flex items-center gap-1 rounded-lg bg-[#fee2e2] px-3 py-1.5 text-sm font-semibold text-[#ef4444]">
        <TrendingUp size={16} strokeWidth={2.5} /> {certification.roi}
      </span>
      <span className="flex items-center gap-1 rounded-lg bg-[#e0f2fe] px-3 py-1.5 text-sm font-semibold text-[#0284c7]">
        <TrendingDown size={16} strokeWidth={2.5} /> {certification.mdd}
      </span>
      <span className="flex items-center gap-1 rounded-lg bg-[#dcfce7] px-3 py-1.5 text-sm font-semibold text-[#16a34a]">
        <Zap size={16} strokeWidth={2.5} fill="currentColor" /> {certification.winRate}
      </span>
    </div>
  );
}
