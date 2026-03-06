'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Loader2, X } from 'lucide-react';

import useDebounce from '@/hooks/useDebounce';
import { searchSymbols, SymbolSearchResult } from '@/domains/market-data/api/symbolApi';

export default function SearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SymbolSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const debouncedQuery = useDebounce(query.trim(), 300);

  /** API 검색 */
  useEffect(() => {
    if (!debouncedQuery) {
      setResults([]);
      setIsOpen(false);
      setError(null);
      return;
    }

    const fetchResults = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const page = await searchSymbols(debouncedQuery);
        setResults(page.content);
        setIsOpen(true);
        setHighlightedIndex(-1);
      } catch (err) {
        console.error('[SearchBar] 검색 실패:', err);
        setError('검색에 실패했습니다');
        setResults([]);
        setIsOpen(true);
      } finally {
        setIsLoading(false);
      }
    };

    fetchResults();
  }, [debouncedQuery]);

  /** 종목 선택 */
  const handleSelect = useCallback(
    (symbol: SymbolSearchResult) => {
      setQuery('');
      setIsOpen(false);
      setResults([]);
      router.push(
        `/market-data?symbol=${symbol.code}&symbol_id=${symbol.id}&name=${encodeURIComponent(symbol.name)}`,
      );
    },
    [router],
  );

  /** 외부 클릭 시 닫기 */
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  /** 키보드 네비게이션 */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || results.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < results.length) {
          handleSelect(results[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        inputRef.current?.blur();
        break;
    }
  };

  /** 입력 초기화 */
  const handleClear = () => {
    setQuery('');
    setResults([]);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  /** 시장 배지 색상 */
  const getMarketBadgeStyle = (market: string) => {
    if (market === 'KOSDAQ') return 'bg-purple-100 text-purple-700';
    return 'bg-blue-100 text-blue-700';
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      {/* 검색 입력 */}
      <div className="relative flex items-center">
        <Search size={16} className="pointer-events-none absolute left-3 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="종목 검색 (예: 삼성전자)"
          className="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pr-9 pl-9 text-sm text-gray-900 transition-colors placeholder:text-gray-400 focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-1 focus:ring-[var(--color-oatmeal-brown)]/30 focus:outline-none"
        />
        {/* 로딩 / 클리어 아이콘 */}
        {isLoading ? (
          <Loader2 size={16} className="absolute right-3 animate-spin text-gray-400" />
        ) : query ? (
          <button
            onClick={handleClear}
            className="absolute right-3 text-gray-400 transition-colors hover:text-gray-600"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>

      {/* 드롭다운 결과 */}
      {isOpen && (
        <div className="absolute top-full z-50 mt-1 w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
          {error ? (
            <div className="px-4 py-6 text-center text-sm text-gray-400">{error}</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-gray-400">검색 결과가 없습니다</div>
          ) : (
            <ul className="max-h-[320px] overflow-y-auto py-1">
              {results.map((item, index) => (
                <li
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`flex cursor-pointer items-center justify-between px-4 py-2.5 transition-colors ${
                    index === highlightedIndex
                      ? 'bg-[var(--color-oatmeal-green)]/40'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  {/* 왼쪽: 종목명 + 코드 + 섹터 */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-900">{item.name}</span>
                    <span className="text-xs text-gray-400">{item.code}</span>
                    {item.sector && (
                      <span className="rounded bg-[var(--color-oatmeal-green-dark)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-oatmeal-brown)]">
                        {item.sector}
                      </span>
                    )}
                  </div>
                  {/* 오른쪽: 시장 배지 */}
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${getMarketBadgeStyle(item.market)}`}
                  >
                    {item.market}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
