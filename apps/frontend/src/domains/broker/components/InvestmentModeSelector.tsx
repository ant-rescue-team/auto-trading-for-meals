'use client';

import React from 'react';
import { InvestmentMode, useBrokerStore } from '../store/brokerStore';

const InvestmentModeSelector = () => {
  const { investmentMode, setInvestmentMode } = useBrokerStore();

  const modes: { key: InvestmentMode; label: string }[] = [
    { key: 'paper', label: '모의투자' },
    { key: 'live', label: '실전투자' },
  ];

  return (
    <div className="flex flex-col items-center gap-2 py-6">
      <span className="text-sm font-medium text-zinc-500">투자 모드 선택</span>
      <div className="inline-flex overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 shadow-sm">
        {modes.map((mode) => {
          const isActive = investmentMode === mode.key;
          return (
            <button
              key={mode.key}
              onClick={() => setInvestmentMode(mode.key)}
              className={`relative cursor-pointer px-8 py-3 text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? 'bg-[var(--color-oatmeal-brown)] text-white'
                  : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600'
              }`}
            >
              {mode.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default InvestmentModeSelector;
