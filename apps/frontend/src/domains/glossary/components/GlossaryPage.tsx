'use client';

import React, { useEffect, useMemo } from 'react';
import GlossarySidebar from './GlossarySidebar';
import GlossarySearch from './GlossarySearch';
import GlossaryCardGrid from './GlossaryCardGrid';
import GlossaryDetailPanel from './GlossaryDetailPanel';
import { useGlossaryStore } from '../store/glossaryStore';
import { ChatbotContainer } from '@/domains/strategy/components/chatbot/ChatbotContainer';

const GlossaryPage = () => {
  const {
    selectedTermId,
    fetchInitial,
    isPanelExpanded,
    terms,
    guideTerms,
    searchQuery,
    selectedCategory,
    selectedLevels,
    showBookmarksOnly,
    showGuideOnly,
  } = useGlossaryStore();

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  const glossaryChatContext = useMemo(() => {
    const termMap = new Map<string, (typeof terms)[number]>();
    [...terms, ...guideTerms].forEach((term) => {
      if (!termMap.has(term.id)) {
        termMap.set(term.id, term);
      }
    });

    const selectedTerm = selectedTermId ? termMap.get(selectedTermId) : null;
    const relatedPreview = selectedTerm
      ? selectedTerm.related_terms.slice(0, 5)
      : [];

    return JSON.stringify({
      mode: 'glossary',
      selectedTerm: selectedTerm
        ? {
            id: selectedTerm.id,
            termKo: selectedTerm.term_ko,
            termEn: selectedTerm.term_en,
            category: selectedTerm.category,
            shortDefinition: selectedTerm.short_definition,
            easyExplanation: selectedTerm.easy_explanation,
            detailedDefinition: selectedTerm.detailed_definition,
            examplePreview:
              selectedTerm.examples && selectedTerm.examples.length > 0
                ? `${selectedTerm.examples[0].situation}: ${selectedTerm.examples[0].explanation}`
                : '',
            cautionsPreview: selectedTerm.cautions?.slice(0, 2) ?? [],
            whyItMattersPreview: selectedTerm.why_it_matters?.slice(0, 2) ?? [],
          }
        : null,
      filters: {
        searchQuery: searchQuery || null,
        category: selectedCategory,
        levels: Array.from(selectedLevels),
        showBookmarksOnly,
        showGuideOnly,
      },
      relatedPreview,
    });
  }, [
    terms,
    guideTerms,
    selectedTermId,
    searchQuery,
    selectedCategory,
    selectedLevels,
    showBookmarksOnly,
    showGuideOnly,
  ]);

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

      <ChatbotContainer strategyId="GLOSSARY" strategyContext={glossaryChatContext} />
    </div>
  );
};

export default GlossaryPage;
