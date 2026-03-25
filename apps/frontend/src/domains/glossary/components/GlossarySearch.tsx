'use client';

import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { useGlossaryStore } from '../store/glossaryStore';

const GlossarySearch = () => {
  const { searchQuery, setSearch, executeSearch } = useGlossaryStore();
  const [localQuery, setLocalQuery] = useState(searchQuery);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localQuery !== searchQuery) {
        setSearch(localQuery);
        executeSearch(localQuery);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [localQuery, setSearch, executeSearch, searchQuery]);

  return (
    <div className="relative">
      <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
      <input
        type="text"
        value={localQuery}
        onChange={(e) => setLocalQuery(e.target.value)}
        placeholder="용어 검색..."
        className="h-10 w-[240px] rounded-lg border border-zinc-200 bg-white pr-4 pl-9 text-sm text-zinc-700 transition-colors placeholder:text-zinc-400 focus:border-[var(--color-oatmeal-green-dark)] focus:ring-1 focus:ring-[var(--color-oatmeal-green-dark)] focus:outline-none"
      />
    </div>
  );
};

export default GlossarySearch;
