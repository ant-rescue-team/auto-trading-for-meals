"use client";

import React, { useState } from 'react';
import InvestmentIndicators from './InvestmentIndicators';
import SupplyDemandTab from './SupplyDemandTab';
import FinancialTab from './FinancialTab';

type TabType = '투자지표' | '수급' | '재무';

const TABS: TabType[] = ['투자지표', '수급', '재무'];

interface FinancialTableTabsProps {
  symbolId: number;
}

export default function FinancialTableTabs({ symbolId }: FinancialTableTabsProps) {
  const [activeTab, setActiveTab] = useState<TabType>('투자지표');

  return (
    <div className="w-full border-t border-gray-200">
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
      <div className="bg-white p-4">
        {activeTab === '투자지표' && <InvestmentIndicators symbolId={symbolId} />}
        {activeTab === '수급' && <SupplyDemandTab symbolId={symbolId} />}
        {activeTab === '재무' && <FinancialTab symbolId={symbolId} />}
      </div>

    </div>
  );
}
