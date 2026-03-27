'use client';

import { create } from 'zustand';
import type { GlossaryCategory, GlossaryLevel, GlossaryTerm } from '../types/glossary';
import {
  fetchAllGlossaryTerms,
  searchGlossaryTerms,
  fetchBookmarks,
  addBookmark,
  removeBookmark,
} from '../api/glossaryApi';

interface GlossaryState {
  // Filters
  selectedLevels: Set<GlossaryLevel>;
  selectedCategory: GlossaryCategory;
  searchQuery: string;
  bookmarkedIds: Set<string>;
  selectedTermId: string | null;
  termHistory: string[];
  historyIndex: number;
  isPanelExpanded: boolean;
  currentPage: number;
  showBookmarksOnly: boolean;
  showGuideOnly: boolean;

  // Data
  terms: GlossaryTerm[];
  guideTerms: GlossaryTerm[];
  allTerms: GlossaryTerm[]; // New: persistent master list
  isLoading: boolean;

  // Actions
  toggleLevel: (level: GlossaryLevel) => void;
  setCategory: (category: GlossaryCategory) => void;
  setSearch: (query: string) => void;
  toggleBookmark: (termId: string) => Promise<void>;
  selectTerm: (termId: string | null) => void;
  goBack: () => void;
  goForward: () => void;
  togglePanelExpand: () => void;
  setPanelExpanded: (expanded: boolean) => void;
  setPage: (page: number) => void;
  setShowBookmarksOnly: (show: boolean) => void;
  setShowGuideOnly: (show: boolean) => void;

  // Async Actions
  fetchInitial: () => Promise<void>;
  executeSearch: (query: string) => Promise<void>;
}

export const useGlossaryStore = create<GlossaryState>((set, get) => ({
  selectedLevels: new Set<GlossaryLevel>(),
  selectedCategory: '전체',
  searchQuery: '',
  bookmarkedIds: new Set<string>(),
  selectedTermId: null,
  termHistory: [],
  historyIndex: -1,
  isPanelExpanded: false,
  currentPage: 1,
  showBookmarksOnly: false,
  showGuideOnly: false,
  terms: [],
  guideTerms: [],
  allTerms: [],
  isLoading: false,

  toggleLevel: (level) =>
    set((state) => {
      const newLevels = new Set(state.selectedLevels);
      if (newLevels.has(level)) {
        newLevels.delete(level);
      } else {
        newLevels.add(level);
      }
      return { selectedLevels: newLevels, currentPage: 1, showGuideOnly: false };
    }),

  setCategory: (category) =>
    set({
      selectedCategory: category,
      showBookmarksOnly: false,
      showGuideOnly: false,
      currentPage: 1,
    }),

  setSearch: (query) => set({ searchQuery: query, currentPage: 1 }),

  toggleBookmark: async (termId) => {
    const isBookmarked = get().bookmarkedIds.has(termId);

    // Optimistic Update
    set((state) => {
      const newBookmarks = new Set(state.bookmarkedIds);
      if (isBookmarked) {
        newBookmarks.delete(termId);
      } else {
        newBookmarks.add(termId);
      }
      return { bookmarkedIds: newBookmarks };
    });

    try {
      if (isBookmarked) {
        await removeBookmark(termId);
      } else {
        await addBookmark(termId);
      }
    } catch (error) {
      console.error('Failed to update bookmark on server:', error);
      // Rollback
      set((state) => {
        const newBookmarks = new Set(state.bookmarkedIds);
        if (isBookmarked) {
          newBookmarks.add(termId);
        } else {
          newBookmarks.delete(termId);
        }
        return { bookmarkedIds: newBookmarks };
      });
    }
  },

  selectTerm: (termId) =>
    set((state) => {
      // If closing the panel
      if (termId === null) {
        return { selectedTermId: null };
      }

      // If clicking the same term, do nothing
      if (state.selectedTermId === termId) {
        return state;
      }

      // Truncate future history if we navigated back and then clicked a new link
      const newHistory = state.termHistory.slice(0, state.historyIndex + 1);
      newHistory.push(termId);

      return {
        selectedTermId: termId,
        termHistory: newHistory,
        historyIndex: newHistory.length - 1,
      };
    }),

  goBack: () =>
    set((state) => {
      if (state.historyIndex > 0) {
        const newIndex = state.historyIndex - 1;
        return {
          historyIndex: newIndex,
          selectedTermId: state.termHistory[newIndex],
        };
      }
      return state;
    }),

  goForward: () =>
    set((state) => {
      if (state.historyIndex < state.termHistory.length - 1) {
        const newIndex = state.historyIndex + 1;
        return {
          historyIndex: newIndex,
          selectedTermId: state.termHistory[newIndex],
        };
      }
      return state;
    }),

  togglePanelExpand: () => set((state) => ({ isPanelExpanded: !state.isPanelExpanded })),
  setPanelExpanded: (expanded) => set({ isPanelExpanded: expanded }),

  setPage: (page) => set({ currentPage: page }),

  setShowBookmarksOnly: (show) =>
    set({ showBookmarksOnly: show, showGuideOnly: false, currentPage: 1 }),

  setShowGuideOnly: (show) =>
    set({ showGuideOnly: show, showBookmarksOnly: false, currentPage: 1 }),

  fetchInitial: async () => {
    set({ isLoading: true });
    try {
      const [allRawTerms, bookmarkIds] = await Promise.all([
        fetchAllGlossaryTerms(),
        fetchBookmarks().catch(() => []), // Catch auth or other empty errors
      ]);
      set({
        allTerms: allRawTerms,
        terms: allRawTerms,
        guideTerms: allRawTerms.filter((t) => t.is_guide),
        bookmarkedIds: new Set(bookmarkIds),
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to fetch glossary terms:', error);
      set({ isLoading: false });
    }
  },

  executeSearch: async (query) => {
    if (!query.trim()) {
      return get().fetchInitial(); // if empty query, re-fetch all
    }
    set({ isLoading: true });
    try {
      const searchResults = await searchGlossaryTerms(query);
      set({
        terms: searchResults,
        guideTerms: searchResults.filter((t) => t.is_guide),
        isLoading: false,
        currentPage: 1,
      });
    } catch (error) {
      console.error('Failed to search glossary terms:', error);
      set({ isLoading: false });
    }
  },
}));
