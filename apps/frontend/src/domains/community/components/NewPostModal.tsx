'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ChevronDown,
  FlaskConical,
  AlertCircle,
  Loader2,
  Search,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useCreatePost } from '@/domains/community/hooks/useCommunity';
import { useWorkspaceStrategies } from '@/domains/dashboard/hooks/useWorkspaceStrategies';
import { toApiCategory } from '../types/community';
import { searchSymbols, SymbolSearchResult } from '@/domains/market-data/api/symbolApi';
import type { StrategyRuleJson } from '@/domains/strategy/contracts/strategyContract';

interface NewPostModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewPostModal({ isOpen, onClose }: NewPostModalProps) {
  const createPostMutation = useCreatePost();
  const { data: strategies = [], isLoading: strategiesLoading } = useWorkspaceStrategies();

  const [isStrategyDropdownOpen, setIsStrategyDropdownOpen] = useState(false);
  const [selectedStrategyId, setSelectedStrategyId] = useState<number | null>(null);
  const [selectedStrategyName, setSelectedStrategyName] = useState<string>('');

  // Strategy sharing options
  const [shareKpis, setShareKpis] = useState(true);
  const [shareUniverse, setShareUniverse] = useState(false);
  const [shareEntry, setShareEntry] = useState(false);
  const [shareMarket, setShareMarket] = useState(false);
  const [shareRisk, setShareRisk] = useState(false);
  const [shareExit, setShareExit] = useState(false);

  // Category & Subcategory
  const [category, setCategory] = useState('전략');
  const [subCategory, setSubCategory] = useState('없음');
  const [customStock, setCustomStock] = useState('');

  // Stock Search Autocomplete States
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<SymbolSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const stockSearchRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  // Close stock search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (stockSearchRef.current && !stockSearchRef.current.contains(event.target as Node)) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search for stocks
  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchResults([]);
      setIsSearchDropdownOpen(false);
      return;
    }

    if (searchTerm === customStock) return;

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchSymbols(searchTerm.trim(), 0, 10);
        setSearchResults(res.content);
        setIsSearchDropdownOpen(true);
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchTerm, customStock]);

  const handleSubmit = () => {
    if (!title.trim() || !content.trim()) {
      setError('제목과 내용은 필수 입력 항목입니다.');
      return;
    }

    setError('');
    let finalTitle = title.trim();
    if (subCategory !== '개별종목' && subCategory !== '없음') {
      finalTitle = `[${subCategory}] ${finalTitle}`;
    } else if (subCategory === '개별종목' && customStock.trim()) {
      finalTitle = `[${customStock.trim()}] ${finalTitle}`;
    }

    let finalContent = content.trim();

    // JSON 형식으로 자랑할 전략 데이터 병합
    if (selectedStrategyId) {
      const selectedDef = strategies.find((s) => Number(s.id) === selectedStrategyId);
      if (selectedDef) {
        type CardData = {
          name: string;
          totalReturn?: string;
          mdd?: string;
          winRate?: string;
          universe?: { targetMode: string; markets?: string };
          entry?: string;
          market?: string;
          risk?: string;
          exit?: string;
        };
        const cardData: CardData = {
          name: selectedDef.name,
          totalReturn: shareKpis ? selectedDef.kpis.totalReturn : undefined,
          mdd: shareKpis ? selectedDef.kpis.mdd : undefined,
          winRate: shareKpis ? selectedDef.kpis.winRate : undefined,
        };

        if (shareUniverse && selectedDef.rawDraft) {
          cardData.universe = {
            targetMode:
              selectedDef.rawDraft.scope?.targetMode === 'universe'
                ? '전체 종목'
                : '조건 부합 종목',
            markets: selectedDef.rawDraft.scope?.universeMarkets?.join(', '),
          };
        }

        if (shareEntry && selectedDef.rawDraft) {
          cardData.entry =
            selectedDef.rawDraft.rulesBySection?.entry
              ?.map((e: StrategyRuleJson) => e.expression)
              .join('\n') || '조건 없음';
        }

        if (shareMarket && selectedDef.rawDraft) {
          cardData.market =
            selectedDef.rawDraft.rulesBySection?.regime
              ?.map((r: StrategyRuleJson) => r.expression)
              .join('\n') || '조건 없음';
        }

        if (shareRisk && selectedDef.rawDraft) {
          cardData.risk =
            selectedDef.rawDraft.rulesBySection?.sizing
              ?.map((s: StrategyRuleJson) => s.expression)
              .join('\n') || '조건 없음';
        }

        if (shareExit && selectedDef.rawDraft) {
          cardData.exit =
            selectedDef.rawDraft.rulesBySection?.exit
              ?.map((e: StrategyRuleJson) => e.expression)
              .join('\n') || '조건 없음';
        }

        // Remove undefined keys so the JSON is extremely clean
        (Object.keys(cardData) as (keyof typeof cardData)[]).forEach(
          (key) => cardData[key] === undefined && delete cardData[key],
        );

        finalContent += `\n\n[STRATEGY_CARD]${JSON.stringify(cardData)}[/STRATEGY_CARD]\n`;
      }
    }

    createPostMutation.mutate(
      {
        category: toApiCategory(category),
        title: finalTitle,
        content: finalContent,
        portfolioId: selectedStrategyId,
      },
      {
        onSuccess: () => {
          setTitle('');
          setContent('');
          setCategory('전략');
          setSubCategory('없음');
          setCustomStock('');
          setSelectedStrategyId(null);
          setSelectedStrategyName('');
          setShareKpis(true);
          setShareUniverse(false);
          setShareEntry(false);
          setShareMarket(false);
          setShareRisk(false);
          setShareExit(false);
          setSearchTerm('');
          onClose();
        },
        onError: (err: unknown) => {
          console.error('[CreatePost Error]', err);
          setError('게시글 등록에 실패했습니다. 다시 시도해 주세요.');
        },
      },
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-[#f8f6f0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-1 text-zinc-400 transition-colors hover:text-zinc-600"
        >
          <X size={24} />
        </button>

        <div className="border-b border-zinc-200/50 px-8 pt-8 pb-6">
          <h2 className="mb-1.5 text-[24px] font-bold text-zinc-900">새 글 작성</h2>
          <p className="text-[15px] font-medium text-zinc-500">
            전략, 종목, 또는 투자 관련 주제로 게시글을 작성하세요
          </p>
        </div>

        <div className="flex max-h-[70vh] flex-col gap-6 overflow-y-auto px-8 py-6">
          <div className="flex gap-4">
            {/* 1. 상위 카테고리 */}
            <div className="flex w-1/3 flex-col gap-2">
              <label className="text-[14px] font-bold text-zinc-900">상위 카테고리</label>
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="focus:ring-oatmeal-brown/30 w-full appearance-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-[14px] font-medium text-zinc-800 focus:ring-2 focus:outline-none"
                >
                  <option value="전략">전략</option>
                  <option value="종목토론">종목토론</option>
                  <option value="자유">자유</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400"
                  size={18}
                />
              </div>
            </div>

            {/* 2. 하위 카테고리 (말머리) */}
            <div className="flex w-1/3 flex-col gap-2">
              <label className="text-[14px] font-bold text-zinc-900">말머리 (선택)</label>
              <div className="relative">
                <select
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  className="focus:ring-oatmeal-brown/30 w-full appearance-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-[14px] font-medium text-zinc-800 focus:ring-2 focus:outline-none"
                >
                  <option value="없음">선택 안함</option>
                  <option value="질문">질문</option>
                  <option value="잡담">잡담</option>
                  <option value="정보">정보</option>
                  <option value="개별종목">개별종목 (직접입력)</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400"
                  size={18}
                />
              </div>
            </div>

            {/* 3. 개별 종목 입력칸 (하위 카테고리가 '개별종목'인 경우만) */}
            {subCategory === '개별종목' && (
              <div ref={stockSearchRef} className="relative flex w-1/3 flex-col gap-2">
                <label className="text-[14px] font-bold text-zinc-900">종목명 (검색)</label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <Search className="h-4 w-4 text-zinc-400" />
                  </div>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      if (e.target.value !== customStock) setCustomStock('');
                    }}
                    onFocus={() => {
                      if (searchResults.length > 0) setIsSearchDropdownOpen(true);
                    }}
                    placeholder="예: 삼성전자"
                    className="focus:ring-oatmeal-brown/30 w-full rounded-xl border border-zinc-200 bg-white py-2.5 pr-3 pl-9 text-[14px] font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
                  />
                  {isSearching && (
                    <div className="absolute inset-y-0 right-3 flex items-center">
                      <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                    </div>
                  )}
                </div>

                {isSearchDropdownOpen && searchResults.length > 0 && (
                  <div className="absolute top-[80px] left-0 z-50 w-full overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
                    {searchResults.map((stock) => (
                      <div
                        key={stock.id}
                        className="flex cursor-pointer flex-col px-4 py-2.5 transition-colors hover:bg-zinc-50"
                        onClick={() => {
                          setCustomStock(stock.name);
                          setSearchTerm(stock.name);
                          setIsSearchDropdownOpen(false);
                        }}
                      >
                        <span className="text-[13px] font-semibold text-zinc-800">
                          {stock.name}
                        </span>
                        <span className="text-[11px] text-zinc-400">{stock.code}</span>
                      </div>
                    ))}
                  </div>
                )}
                {isSearchDropdownOpen &&
                  searchTerm &&
                  searchResults.length === 0 &&
                  !isSearching && (
                    <div className="absolute top-[80px] left-0 z-50 w-full overflow-hidden rounded-xl border border-zinc-200 bg-white px-4 py-3 text-center text-[12px] text-zinc-500 shadow-lg">
                      검색 결과가 없습니다.
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* 전략 연동 섹션 */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-oatmeal-brown)] bg-[#fdfaf5] p-5 shadow-sm">
            <div className="relative flex flex-col gap-2">
              <label className="flex items-center gap-1.5 text-[15px] font-bold text-[var(--color-oatmeal-brown)]">
                <FlaskConical size={18} />내 전략 자랑하기 연동{' '}
                <span className="text-[13px] font-normal text-zinc-400">(선택)</span>
              </label>
              <div
                className="relative cursor-pointer"
                onClick={() => setIsStrategyDropdownOpen(!isStrategyDropdownOpen)}
              >
                <div
                  className={`w-full border bg-white ${isStrategyDropdownOpen ? 'border-oatmeal-brown ring-oatmeal-brown/20 ring-2' : 'border-zinc-200'} flex items-center justify-between rounded-xl px-4 py-3 font-medium text-zinc-800 transition-all`}
                >
                  <span>{selectedStrategyName || '전략 선택...'}</span>
                  <ChevronDown
                    className={`text-zinc-400 transition-transform ${isStrategyDropdownOpen ? 'rotate-180' : ''}`}
                    size={20}
                  />
                </div>

                {isStrategyDropdownOpen && (
                  <div className="absolute top-full left-0 z-50 mt-2 w-full overflow-hidden rounded-xl border border-zinc-200 bg-[#f8f6f0] p-1.5 text-[15px] font-medium shadow-lg">
                    <div
                      className="cursor-pointer rounded-lg px-4 py-3 text-zinc-600 transition-colors hover:bg-zinc-200/50"
                      onClick={() => {
                        setSelectedStrategyId(null);
                        setSelectedStrategyName('');
                        setIsStrategyDropdownOpen(false);
                      }}
                    >
                      선택 안함
                    </div>
                    {strategiesLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                      </div>
                    ) : strategies.length === 0 ? (
                      <div className="px-4 py-3 text-zinc-400">저장된 전략이 없습니다</div>
                    ) : (
                      strategies.map((strategy) => (
                        <div
                          key={strategy.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-4 py-3 transition-colors hover:bg-zinc-200/50"
                          onClick={() => {
                            setSelectedStrategyId(Number(strategy.id));
                            setSelectedStrategyName(strategy.name);
                            setIsStrategyDropdownOpen(false);
                          }}
                        >
                          <span className="text-zinc-800">{strategy.name}</span>
                          <span className="text-[11px] text-zinc-400">
                            {strategy.status === 'active' ? '가동중' : '대기중'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {selectedStrategyId !== null && (
              <div className="mt-1 flex flex-col gap-3 border-t border-[var(--color-oatmeal-brown)]/20 pt-4">
                <p className="text-[13px] font-semibold text-[var(--color-oatmeal-brown)]">
                  게시글에 노출할 정보 수준을 선택해주세요:
                </p>
                <div className="flex flex-col gap-2.5">
                  <label className="flex cursor-pointer items-center gap-2 text-[14px] font-medium text-zinc-800 transition-colors hover:text-[var(--color-oatmeal-brown)]">
                    {shareKpis ? (
                      <CheckSquare className="h-5 w-5 text-[var(--color-oatmeal-brown)]" />
                    ) : (
                      <Square className="h-5 w-5 text-zinc-300" />
                    )}
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={shareKpis}
                      onChange={() => setShareKpis(!shareKpis)}
                    />
                    1. 수익률 및 승률 요약 (필수 권장)
                  </label>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 pr-2 pl-7">
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-700 transition-colors hover:text-[var(--color-oatmeal-brown)]">
                      {shareUniverse ? (
                        <CheckSquare className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />
                      ) : (
                        <Square className="h-4 w-4 text-zinc-300" />
                      )}
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={shareUniverse}
                        onChange={() => setShareUniverse(!shareUniverse)}
                      />
                      유니버스 설정
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-700 transition-colors hover:text-[var(--color-oatmeal-brown)]">
                      {shareEntry ? (
                        <CheckSquare className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />
                      ) : (
                        <Square className="h-4 w-4 text-zinc-300" />
                      )}
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={shareEntry}
                        onChange={() => setShareEntry(!shareEntry)}
                      />
                      진입 조건 설정
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-700 transition-colors hover:text-[var(--color-oatmeal-brown)]">
                      {shareMarket ? (
                        <CheckSquare className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />
                      ) : (
                        <Square className="h-4 w-4 text-zinc-300" />
                      )}
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={shareMarket}
                        onChange={() => setShareMarket(!shareMarket)}
                      />
                      시장 필터
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-700 transition-colors hover:text-[var(--color-oatmeal-brown)]">
                      {shareRisk ? (
                        <CheckSquare className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />
                      ) : (
                        <Square className="h-4 w-4 text-zinc-300" />
                      )}
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={shareRisk}
                        onChange={() => setShareRisk(!shareRisk)}
                      />
                      리스크 관리 설정
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-zinc-700 transition-colors hover:text-[var(--color-oatmeal-brown)]">
                      {shareExit ? (
                        <CheckSquare className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />
                      ) : (
                        <Square className="h-4 w-4 text-zinc-300" />
                      )}
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={shareExit}
                        onChange={() => setShareExit(!shareExit)}
                      />
                      청산 조건
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[15px] font-bold text-zinc-900">제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="게시글 제목을 입력하세요"
              className="focus:ring-oatmeal-brown/30 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3.5 font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[15px] font-bold text-zinc-900">내용</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="상세한 내용을 입력하세요..."
              className="focus:ring-oatmeal-brown/30 min-h-[200px] w-full resize-none rounded-xl border border-zinc-200 bg-white px-4 py-4 leading-relaxed font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
            />
            {error && (
              <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-red-100 bg-red-50/80 p-3 text-sm font-bold text-red-500">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-zinc-200/50 bg-[#f8f6f0] px-8 py-6">
          <button
            onClick={onClose}
            className="rounded-xl px-6 py-2.5 font-bold text-zinc-600 transition-colors hover:bg-zinc-200/50"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={createPostMutation.isPending}
            className="bg-oatmeal-brown rounded-xl px-8 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-[#6b5f42] disabled:opacity-50"
          >
            {createPostMutation.isPending ? '게시 중...' : '게시하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
