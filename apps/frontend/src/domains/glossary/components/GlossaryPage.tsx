'use client';

import React, { useEffect } from 'react';
import GlossarySidebar from './GlossarySidebar';
import GlossarySearch from './GlossarySearch';
import GlossaryCardGrid from './GlossaryCardGrid';
import GlossaryDetailPanel from './GlossaryDetailPanel';
import { useGlossaryStore } from '../store/glossaryStore';

const GlossaryPage = () => {
  const { selectedTermId, fetchInitial, isPanelExpanded } = useGlossaryStore();

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  return (
    <div className="flex h-[calc(100vh-56px)] overflow-hidden">
      {/* Left Sidebar */}
      <GlossarySidebar />

      {/* Main Content */}
      <div
        className={`flex flex-col overflow-hidden ${isPanelExpanded && selectedTermId ? 'hidden' : 'flex-1'}`}
      >
        {/* Search Bar */}
        <div className="flex h-14 items-center justify-end border-b border-[#e8e0c8] px-6">
          <GlossarySearch />
        </div>

        {/* Card Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <GlossaryCardGrid />
        </div>
      </div>

      {/* Right Detail Panel */}
      {selectedTermId && <GlossaryDetailPanel />}
    </div>
  );
};

export default GlossaryPage;
