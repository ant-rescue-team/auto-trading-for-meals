'use client';

import { create } from 'zustand';
import type { GlossaryCategory, GlossaryLevel } from '../types/glossary';

interface GlossaryState {
  // Filters
  selectedLevels: Set<GlossaryLevel>;
  selectedCategory: GlossaryCategory;
  searchQuery: string;
  bookmarkedIds: Set<string>;
  selectedTermId: string | null;
  currentPage: number;
  showBookmarksOnly: boolean;
  showGuideOnly: boolean;

  // Actions
  toggleLevel: (level: GlossaryLevel) => void;
  setCategory: (category: GlossaryCategory) => void;
  setSearch: (query: string) => void;
  toggleBookmark: (termId: string) => void;
  selectTerm: (termId: string | null) => void;
  setPage: (page: number) => void;
  setShowBookmarksOnly: (show: boolean) => void;
  setShowGuideOnly: (show: boolean) => void;
}

const loadBookmarks = (): Set<string> => {
  if (typeof window === 'undefined') return new Set();
  try {
    const stored = localStorage.getItem('glossary-bookmarks');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  } catch {
    return new Set();
  }
};

const saveBookmarks = (ids: Set<string>) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('glossary-bookmarks', JSON.stringify([...ids]));
};

export const useGlossaryStore = create<GlossaryState>((set) => ({
  selectedLevels: new Set<GlossaryLevel>(),
  selectedCategory: '전체',
  searchQuery: '',
  bookmarkedIds: loadBookmarks(),
  selectedTermId: null,
  currentPage: 1,
  showBookmarksOnly: false,
  showGuideOnly: false,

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

  toggleBookmark: (termId) =>
    set((state) => {
      const newBookmarks = new Set(state.bookmarkedIds);
      if (newBookmarks.has(termId)) {
        newBookmarks.delete(termId);
      } else {
        newBookmarks.add(termId);
      }
      saveBookmarks(newBookmarks);
      return { bookmarkedIds: newBookmarks };
    }),

  selectTerm: (termId) => set({ selectedTermId: termId }),

  setPage: (page) => set({ currentPage: page }),

  setShowBookmarksOnly: (show) => set({ showBookmarksOnly: show, currentPage: 1 }),

  setShowGuideOnly: (show) =>
    set({ showGuideOnly: show, showBookmarksOnly: false, currentPage: 1 }),
}));
