'use client';

import React from 'react';
import { InvestmentMode, useBrokerStore } from '../store/brokerStore';
import { Shield, Zap } from 'lucide-react';

interface Props {
  variant?: 'default' | 'compact';
}

const InvestmentModeSelector = ({ variant = 'default' }: Props) => {
  const { investmentMode, setInvestmentMode } = useBrokerStore();

  const handleModeChange = (mode: InvestmentMode) => {
    console.log('[DEBUG] Investment Mode Changed:', mode);
    setInvestmentMode(mode);
  };

  const isCompact = variant === 'compact';

  // Classes specifically adjusted for compact mode vs default mode
  const containerPy = isCompact ? '' : 'py-8';
  const labelHidden = isCompact ? 'hidden' : 'block';
  const pillPadding = isCompact ? 'p-0.5' : 'p-1.5';
  
  // Slide background dimensions changes
  const slideW = isCompact ? 'w-[70px]' : 'w-[140px]';
  const slideY = isCompact ? 'top-0.5 bottom-0.5' : 'top-1.5 bottom-1.5';
  
  // Button dimensions changes
  const btnW = isCompact ? 'w-[70px]' : 'w-[140px]';
  const btnPy = isCompact ? 'py-1' : 'py-2.5';
  const fontSize = isCompact ? 'text-[10px]' : 'text-[15px]';
  const iconSize = isCompact ? 12 : 18;

  return (
    <div className={`flex flex-col items-center gap-3 ${containerPy}`}>
      <span className={`text-sm font-bold tracking-wider text-zinc-400 uppercase ${labelHidden}`}>
        투자 모드 선택
      </span>
      
      <div className={`relative inline-flex rounded-full bg-zinc-100 ${pillPadding} shadow-inner border border-zinc-200/60`}>
        {/* Animated Background Indicator */}
        <div
          className={`absolute ${slideY} ${slideW} rounded-full transition-transform duration-300 ease-in-out ${
            investmentMode === 'paper' 
              ? 'translate-x-0 bg-sky-500 shadow-md ring-1 ring-sky-600/20' 
              : 'translate-x-full bg-rose-500 shadow-md ring-1 ring-rose-600/20'
          }`}
        />
        
        {/* 모의투자 버튼 */}
        <button
          type="button"
          onClick={() => handleModeChange('paper')}
          className={`relative z-10 flex ${btnW} items-center justify-center gap-1.5 ${btnPy} ${fontSize} font-bold transition-colors duration-300 ${
            investmentMode === 'paper' ? 'text-white' : 'text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <Shield size={iconSize} className={investmentMode === 'paper' ? 'text-sky-100' : 'text-zinc-400'} />
          {!isCompact && '모의투자'}
          {isCompact && 'PAPER'}
        </button>

        {/* 실전투자 버튼 */}
        <button
          type="button"
          onClick={() => handleModeChange('live')}
          className={`relative z-10 flex ${btnW} items-center justify-center gap-1.5 ${btnPy} ${fontSize} font-bold transition-colors duration-300 ${
            investmentMode === 'live' ? 'text-white' : 'text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <Zap size={iconSize} className={investmentMode === 'live' ? 'text-rose-100 fill-rose-100/50' : 'text-zinc-400'} />
          {!isCompact && '실전투자'}
          {isCompact && 'LIVE'}
        </button>
      </div>
    </div>
  );
};

export default InvestmentModeSelector;
