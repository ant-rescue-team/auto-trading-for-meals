"use client";

import React, { useState } from 'react';
import InvestmentIndicators from './InvestmentIndicators';

type TabType = '투자지표' | '수급' | '재무';

const TABS: TabType[] = ['투자지표', '수급', '재무'];

export default function FinancialTableTabs() {
  const [activeTab, setActiveTab] = useState<TabType>('투자지표');

  return (
    <div className="w-full mt-6 mb-4">
      {/* Tabs Header */}
      <div className="flex items-center gap-6 border-b border-gray-200 px-4">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`py-3 px-2 text-sm font-medium transition-colors relative ${activeTab === tab
              ? 'text-gray-900'
              : 'text-gray-500 hover:text-gray-700'
              }`}
          >
            {tab}
            {activeTab === tab && (
              <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gray-900" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-4 bg-white/50 rounded-b-lg">
        {activeTab === '투자지표' && <InvestmentIndicators />}
        {activeTab === '수급' && (
          <div className="flex h-[300px] items-center justify-center text-gray-400 text-sm">
            수급 데이터 (준비 중...)
          </div>
        )}
        {activeTab === '재무' && (
          <div className="flex h-[300px] items-center justify-center text-gray-400 text-sm">
            재무 데이터 (준비 중...)
          </div>
        )}
      </div>
    </div>
  );
}
