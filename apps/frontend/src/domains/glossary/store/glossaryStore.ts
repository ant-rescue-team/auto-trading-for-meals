'use client';

import { create } from 'zustand';
import type { GlossaryCategory } from '../types/glossary';

interface GlossaryState {
  selectedCategory: GlossaryCategory;
  searchQuery: string;
  bookmarkedIds: Set<string>;
  selectedTermId: string | null;
  currentPage: number;

  setCategory: (category: GlossaryCategory) => void;
  setSearch: (query: string) => void;
  toggleBookmark: (termId: string) => void;
  selectTerm: (termId: string | null) => void;
  setPage: (page: number) => void;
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
  selectedCategory: '전체',
  searchQuery: '',
  bookmarkedIds: loadBookmarks(),
  selectedTermId: null,
  currentPage: 1,

  setCategory: (category) => set({ selectedCategory: category, currentPage: 1 }),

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
}));
