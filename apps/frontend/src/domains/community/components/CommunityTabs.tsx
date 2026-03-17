import React from 'react';

import { TABS } from '../constants/community';

interface CommunityTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function CommunityTabs({ activeTab, onTabChange }: CommunityTabsProps) {
  return (
    <div className="mt-2 flex items-center gap-2">
      {TABS.map((tab) => (
        <button
          key={tab}
          onClick={() => onTabChange(tab)}
          className={`rounded-full px-4 py-1.5 text-[15px] font-medium transition-colors ${
            activeTab === tab
              ? tab === '전체'
                ? 'bg-oatmeal-green text-oatmeal-brown ring-oatmeal-brown/20 ring-1'
                : tab === '전략'
                  ? 'bg-[#fee2e2] text-[#ef4444] ring-1 ring-[#ef4444]/20'
                  : tab === '종목토론'
                    ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-700/20'
                    : 'bg-purple-100 text-purple-700 ring-1 ring-purple-700/20'
              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
