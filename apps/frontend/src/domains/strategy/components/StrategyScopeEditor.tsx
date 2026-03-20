import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  getSectorHierarchyCached,
  peekSectorHierarchyCache,
  SymbolSectorHierarchy,
} from '@/domains/market-data/api/symbolApi';
import { DataBlock, StrategySectorSelection, UniverseMarket } from '@/domains/strategy/types';

type DataScope = Pick<DataBlock, 'universeMarkets' | 'sectorScope'>;

type StrategyScopeEditorProps = {
  block: DataBlock;
  onChangeScope: (scope: DataScope) => void;
};

const MARKET_OPTIONS: UniverseMarket[] = ['KOSPI', 'KOSDAQ', 'KOSPI200'];

const SECTOR_MAJOR_LABEL_MAP: Record<string, string> = {
  MANUFACTURING: '제조',
  IT: 'IT',
  FINANCE: '금융',
  HEALTHCARE: '헬스케어',
  CONSTRUCTION: '건설/부동산',
  ENERGY: '에너지',
  CONSUMER: '소비재',
  MEDIA: '미디어',
  TRANSPORT: '운송',
  SERVICE: '서비스',
  HOLDING: '지주사',
};

const toSectorMajorLabel = (sectorMajor: string): string => {
  return SECTOR_MAJOR_LABEL_MAP[sectorMajor] ?? sectorMajor;
};

const isSameSector = (a: StrategySectorSelection, b: StrategySectorSelection): boolean =>
  a.sectorMajor === b.sectorMajor && a.sector === b.sector;

const toSectorKey = (sectorMajor: string, sector: string): string => `${sectorMajor}::${sector}`;

export function StrategyScopeEditor({ block, onChangeScope }: StrategyScopeEditorProps) {
  const [hierarchy, setHierarchy] = useState<SymbolSectorHierarchy[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedMajors, setExpandedMajors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let isMounted = true;
    const cacheFilter = { universes: block.universeMarkets };
    const cached = peekSectorHierarchyCache(cacheFilter);
    if (cached && cached.length > 0) {
      setHierarchy(cached);
      setIsLoading(false);
      setError(null);
      setExpandedMajors((prev) => {
        const next: Record<string, boolean> = { ...prev };
        cached.forEach((item, index) => {
          if (typeof next[item.sectorMajor] !== 'boolean') {
            next[item.sectorMajor] = index < 3;
          }
        });
        return next;
      });
    }
    const fetchHierarchy = async () => {
      if (!cached) {
        setIsLoading(true);
      }
      setError(null);
      try {
        const data = await getSectorHierarchyCached(cacheFilter);
        if (!isMounted) return;
        setHierarchy(data);
        setExpandedMajors((prev) => {
          const next: Record<string, boolean> = { ...prev };
          data.forEach((item, index) => {
            if (typeof next[item.sectorMajor] !== 'boolean') {
              next[item.sectorMajor] = index < 3;
            }
          });
          return next;
        });
      } catch {
        if (!isMounted) return;
        setHierarchy([]);
        setError('업종 목록을 불러오지 못했습니다.');
      } finally {
        if (!isMounted) return;
        setIsLoading(false);
      }
    };
    void fetchHierarchy();
    return () => {
      isMounted = false;
    };
  }, [block.universeMarkets]);

  const allSectorItems = useMemo(
    () =>
      hierarchy.flatMap((majorItem) =>
        majorItem.minors.map((minorItem) => ({
          sectorMajor: majorItem.sectorMajor,
          sector: minorItem.sectorMinor,
        })),
      ),
    [hierarchy],
  );

  const effectiveSelectedSectors = useMemo(() => {
    if (block.sectorScope.sectors.length > 0) {
      return block.sectorScope.sectors;
    }
    return allSectorItems;
  }, [allSectorItems, block.sectorScope.sectors]);

  const writableSelectedSectors = useMemo(() => {
    return effectiveSelectedSectors.map((item) => ({ ...item }));
  }, [effectiveSelectedSectors]);

  const selectedSectorSet = useMemo(() => {
    return new Set(
      effectiveSelectedSectors.map((item) => toSectorKey(item.sectorMajor, item.sector)),
    );
  }, [effectiveSelectedSectors]);

  const totalStockCount = useMemo(
    () => hierarchy.reduce((sum, item) => sum + item.count, 0),
    [hierarchy],
  );

  const selectedStockCount = useMemo(() => {
    if (hierarchy.length === 0) {
      return 0;
    }
    let count = 0;
    for (const majorItem of hierarchy) {
      for (const minorItem of majorItem.minors) {
        const key = toSectorKey(majorItem.sectorMajor, minorItem.sectorMinor);
        if (selectedSectorSet.has(key)) {
          count += minorItem.count;
        }
      }
    }
    return count;
  }, [hierarchy, selectedSectorSet]);

  const isAllSectorSelected = useMemo(() => {
    if (allSectorItems.length === 0) {
      return false;
    }
    return allSectorItems.every((item) => selectedSectorSet.has(toSectorKey(item.sectorMajor, item.sector)));
  }, [allSectorItems, selectedSectorSet]);

  const isPartialSectorSelected = useMemo(() => {
    return selectedSectorSet.size > 0 && !isAllSectorSelected;
  }, [isAllSectorSelected, selectedSectorSet.size]);

  const toggleUniverseMarket = (market: UniverseMarket) => {
    const hasMarket = block.universeMarkets.includes(market);
    const nextMarkets = hasMarket
      ? block.universeMarkets.filter((item) => item !== market)
      : [...block.universeMarkets, market];

    onChangeScope({
      universeMarkets: nextMarkets.length > 0 ? nextMarkets : [market],
      sectorScope: {
        majors: [],
        sectors: block.sectorScope.sectors.map((item) => ({ ...item })),
      },
    });
  };

  const toggleMajor = (sectorMajor: string) => {
    const majorItem = hierarchy.find((item) => item.sectorMajor === sectorMajor);
    if (!majorItem || majorItem.minors.length === 0) {
      return;
    }

    const sectorTargets = majorItem.minors.map((item) => ({
      sectorMajor,
      sector: item.sectorMinor,
    }));
    const isAllChecked = sectorTargets.every((target) =>
      selectedSectorSet.has(toSectorKey(target.sectorMajor, target.sector)),
    );

    const nextSectors = isAllChecked
      ? writableSelectedSectors.filter((item) => item.sectorMajor !== sectorMajor)
      : [
          ...writableSelectedSectors,
          ...sectorTargets.filter(
            (target) =>
              !writableSelectedSectors.some((item) => isSameSector(item, target)),
          ),
        ];

    onChangeScope({
      universeMarkets: [...block.universeMarkets],
      sectorScope: {
        majors: [],
        sectors: nextSectors.map((item) => ({ ...item })),
      },
    });
  };

  const toggleSector = (sectorMajor: string, sector: string) => {
    const target = { sectorMajor, sector };
    const exists = writableSelectedSectors.some((item) => isSameSector(item, target));
    const nextSectors = exists
      ? writableSelectedSectors.filter((item) => !isSameSector(item, target))
      : [...writableSelectedSectors, target];

    onChangeScope({
      universeMarkets: [...block.universeMarkets],
      sectorScope: {
        majors: [],
        sectors: nextSectors.map((item) => ({ ...item })),
      },
    });
  };

  const clearSectorSelection = () => {
    onChangeScope({
      universeMarkets: [...block.universeMarkets],
      sectorScope: {
        majors: [],
        sectors: [],
      },
    });
  };

  const toggleSelectAllSectors = () => {
    onChangeScope({
      universeMarkets: [...block.universeMarkets],
      sectorScope: {
        majors: [],
        sectors: allSectorItems.map((item) => ({ ...item })),
      },
    });
  };

  return (
    <div className="space-y-2 rounded-md border border-zinc-200 bg-white p-2">
      <div className="text-xs font-semibold text-zinc-700">대상 설정 (유니버스 고정)</div>

      <div className="grid grid-cols-2 gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2">
        <div>
          <div className="text-[11px] text-zinc-500">매매 대상 종목</div>
          <div className="text-sm font-semibold text-zinc-900">
            {selectedStockCount.toLocaleString()}
            <span className="ml-1 text-[11px] font-medium text-zinc-500">종목</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-500">전체</div>
          <div className="text-sm font-semibold text-zinc-900">
            {totalStockCount.toLocaleString()}
            <span className="ml-1 text-[11px] font-medium text-zinc-500">종목</span>
          </div>
        </div>
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {MARKET_OPTIONS.map((market) => {
          const checked = block.universeMarkets.includes(market);
          return (
            <label
              key={market}
              className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-700"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleUniverseMarket(market)}
                className="h-3.5 w-3.5"
              />
              <span>{market}</span>
            </label>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <div className="text-[11px] font-semibold text-zinc-700">업종</div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleSelectAllSectors}
            className={`rounded border px-2 py-0.5 text-[10px] ${
              isAllSectorSelected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            전체 선택
          </button>
          <button
            type="button"
            onClick={clearSectorSelection}
            className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[10px] text-zinc-600 hover:bg-zinc-50"
          >
            초기화
          </button>
        </div>
      </div>

      <div className="rounded-md border border-zinc-200 bg-zinc-50 p-1.5">
        {isLoading ? (
          <div className="text-[11px] text-zinc-500">업종 목록을 불러오는 중...</div>
        ) : error ? (
          <div className="text-[11px] text-rose-600">{error}</div>
        ) : hierarchy.length === 0 ? (
          <div className="text-[11px] text-zinc-500">업종 데이터가 없습니다.</div>
        ) : (
          <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
            <div className="rounded border border-zinc-200 bg-white px-2 py-1">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700">
                <input
                  type="checkbox"
                  ref={(el) => {
                    if (el) {
                      el.indeterminate = isPartialSectorSelected;
                    }
                  }}
                  checked={isAllSectorSelected}
                  onChange={toggleSelectAllSectors}
                  className="h-3.5 w-3.5"
                />
                <span className="font-semibold">전체</span>
                <span className="text-zinc-400">{hierarchy.length}</span>
              </label>
            </div>

            {hierarchy.map((majorItem) => {
              const checkedSectorCount = majorItem.minors.reduce((sum, minorItem) => {
                const key = toSectorKey(majorItem.sectorMajor, minorItem.sectorMinor);
                return selectedSectorSet.has(key) ? sum + 1 : sum;
              }, 0);
              const majorChecked =
                majorItem.minors.length > 0 && checkedSectorCount === majorItem.minors.length;
              const majorIndeterminate =
                checkedSectorCount > 0 && checkedSectorCount < majorItem.minors.length;
              const isExpanded = expandedMajors[majorItem.sectorMajor] ?? false;
              return (
                <div key={majorItem.sectorMajor} className="rounded border border-zinc-200 bg-white">
                  <div className="flex items-center gap-1 px-2 py-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMajors((prev) => ({
                          ...prev,
                          [majorItem.sectorMajor]: !isExpanded,
                        }))
                      }
                      className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                      aria-label="업종 펼치기"
                    >
                      {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                    <label className="flex flex-1 cursor-pointer items-center gap-2 text-[11px] text-zinc-700">
                      <input
                        type="checkbox"
                        ref={(el) => {
                          if (el) {
                            el.indeterminate = majorIndeterminate;
                          }
                        }}
                        checked={majorChecked}
                        onChange={() => toggleMajor(majorItem.sectorMajor)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="font-semibold">{toSectorMajorLabel(majorItem.sectorMajor)}</span>
                      <span className="text-zinc-400">{majorItem.minors.length}</span>
                    </label>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-zinc-200 px-3 py-1.5">
                      <div className="space-y-1">
                        {majorItem.minors.map((minorItem) => {
                          const sectorKey = toSectorKey(majorItem.sectorMajor, minorItem.sectorMinor);
                          const sectorChecked = selectedSectorSet.has(sectorKey);
                          return (
                            <label
                              key={sectorKey}
                              className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[11px] text-zinc-700"
                            >
                              <input
                                type="checkbox"
                                checked={sectorChecked}
                                onChange={() => toggleSector(majorItem.sectorMajor, minorItem.sectorMinor)}
                                className="h-3.5 w-3.5"
                              />
                              <span className="truncate">{minorItem.sectorMinor}</span>
                              <span className="text-zinc-400">({minorItem.count.toLocaleString()})</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
