import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { TABS, SUB_TABS } from '../constants/community';

interface CommunityTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  activeSubTab: string;
  onSubTabChange: (tab: string) => void;
  customStock: string;
  onCustomStockChange: (stock: string) => void;
}

export default function CommunityTabs({
  activeTab,
  onTabChange,
  activeSubTab,
  onSubTabChange,
  customStock,
  onCustomStockChange,
}: CommunityTabsProps) {
  const [searchInput, setSearchInput] = useState(customStock);

  useEffect(() => {
    setSearchInput(customStock);
  }, [customStock]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      onCustomStockChange(searchInput.trim());
    }
  };

  return (
    <div className="mt-2 flex flex-col gap-3">
      {/* 1. 상위 종목 탭 */}
      <div className="flex items-center gap-2">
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

      {/* 2. 하위 종목 탭 */}
      <div className="flex flex-wrap items-center gap-2">
        {SUB_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => {
              onSubTabChange(tab);
              if (tab !== '개별종목') onCustomStockChange(''); // 리셋
            }}
            className={`rounded-full px-3.5 py-1 text-[13px] font-semibold transition-colors ${
              activeSubTab === tab
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50'
            }`}
          >
            {tab}
          </button>
        ))}

        {/* 개별 종목 검색 창 */}
        {activeSubTab === '개별종목' && (
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-1.5 overflow-hidden rounded-full border border-zinc-300 bg-white px-3 py-1 shadow-sm focus-within:border-[var(--color-oatmeal-brown)] focus-within:ring-1 focus-within:ring-[var(--color-oatmeal-brown)]"
          >
            <Search className="h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="종목명 입력 후 엔터"
              className="w-32 bg-transparent text-[13px] font-medium text-zinc-800 placeholder-zinc-400 focus:outline-none"
            />
            {customStock && customStock === searchInput && (
              <span className="ml-1 rounded-full bg-[var(--color-oatmeal-green)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--color-oatmeal-brown)]">
                적용됨
              </span>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
