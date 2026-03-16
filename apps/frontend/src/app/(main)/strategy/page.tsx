'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StrategyBuilderTopBar } from '@/domains/strategy/components/StrategyBuilderTopBar';
import { StrategyBuilderWorkspace } from '@/domains/strategy/components/StrategyBuilderWorkspace';
import { StrategyBatchBacktestModal } from '@/domains/strategy/components/StrategyBatchBacktestModal';
import { requestStrategyBacktest } from '@/domains/strategy/api/strategyBacktestApi';
import {
  BacktestState,
  BatchBacktestParams,
} from '@/domains/strategy/contracts/strategyContract';
import { emptyStrategy, filterTemplateOptionsBySection, makeId, sections } from '@/domains/strategy/constants';
import { fetchStrategyWorkspace, saveStrategyWorkspace } from '@/domains/strategy/api/strategyWorkspaceApi';
import {
  DEFAULT_STRATEGY_WORKSPACE,
  fromStrategyWorkspaceJson,
  toStrategyWorkspaceJson,
} from '@/domains/strategy/mappers/strategyWorkspaceMapper';
import {
  DataBlock,
  SavedStrategy,
  Section,
  StrategyMap,
  StrategyTarget,
  UniverseMarket,
} from '@/domains/strategy/types';

type DataScope = Pick<DataBlock, 'universeMarkets' | 'sectorScope'>;

const MAX_STRATEGY_COUNT = 5;
const DEFAULT_UNIVERSE_MARKETS: UniverseMarket[] = ['KOSPI'];
const INITIAL_STRATEGY_STATE = fromStrategyWorkspaceJson(DEFAULT_STRATEGY_WORKSPACE);
const INITIAL_SELECTED_DATA_ID = INITIAL_STRATEGY_STATE.dataBlocks[0]?.id ?? null;

const cloneTargets = (targets: StrategyTarget[]): StrategyTarget[] =>
  targets.map((item) => ({
    symbolId: item.symbolId,
    code: item.code,
    name: item.name,
    market: item.market,
    sectorMajor: item.sectorMajor,
    sectorMinor: item.sectorMinor,
  }));

const cloneSectorScope = (scope: DataBlock['sectorScope']): DataBlock['sectorScope'] => ({
  majors: [...scope.majors],
  minors: scope.minors.map((item) => ({ ...item })),
});

const summarizeDataScope = (scope: DataScope): string => {
  const marketText = `유니버스(${scope.universeMarkets.join(', ') || '미선택'})`;
  if (scope.sectorScope.minors.length > 0) {
    return `${marketText} · 소분류 ${scope.sectorScope.minors.length}개`;
  }
  if (scope.sectorScope.majors.length > 0) {
    return `${marketText} · 대분류 ${scope.sectorScope.majors.length}개`;
  }
  return marketText;
};

const serializeDataScope = (scope: DataScope): string => {
  const marketText = `유니버스: ${scope.universeMarkets.join(', ')}`;
  if (scope.sectorScope.minors.length > 0) {
    return `${marketText} · 소분류 ${scope.sectorScope.minors.length}개`;
  }
  if (scope.sectorScope.majors.length > 0) {
    return `${marketText} · 대분류 ${scope.sectorScope.majors.length}개`;
  }
  return `${marketText} · 업종 전체`;
};

const hasConfiguredTargets = (scope: DataScope): boolean => {
  return scope.universeMarkets.length > 0;
};

const cloneStrategyMap = (source: StrategyMap): StrategyMap => ({
  entry: [...source.entry],
  exit: [...source.exit],
  ranking: [...source.ranking],
  risk: [...source.risk],
  execution: [...source.execution],
});

const toSingleLineStrategyMap = (source: StrategyMap): StrategyMap => ({
  entry: source.entry.length > 0 ? [source.entry[0]] : [],
  ranking: source.ranking.length > 0 ? [source.ranking[0]] : [],
  risk: source.risk.length > 0 ? [source.risk[0]] : [],
  execution: source.execution.length > 0 ? [source.execution[0]] : [],
  exit: source.exit.length > 0 ? [source.exit[0]] : [],
});

const isBacktestOwnedStrategyLine = (line: string): boolean => /^최대보유종목수\s*=/.test(line.trim());

const sanitizeBacktestOwnedLines = (source: StrategyMap): StrategyMap => ({
  entry: source.entry.filter((line) => !isBacktestOwnedStrategyLine(line)),
  ranking: source.ranking.filter((line) => !isBacktestOwnedStrategyLine(line)),
  risk: source.risk.filter((line) => !isBacktestOwnedStrategyLine(line)),
  execution: source.execution.filter((line) => !isBacktestOwnedStrategyLine(line)),
  exit: source.exit.filter((line) => !isBacktestOwnedStrategyLine(line)),
});

const isStrategyFullySelected = (source: StrategyMap): boolean =>
  sections.every((section) => source[section].length > 0);

export default function StrategyBuilderPage() {
  const [dataBlocks, setDataBlocks] = useState<DataBlock[]>(INITIAL_STRATEGY_STATE.dataBlocks);
  const [strategies, setStrategies] = useState<Record<string, StrategyMap>>(
    INITIAL_STRATEGY_STATE.strategies,
  );
  const [backtestStateByBlock, setBacktestStateByBlock] = useState<Record<string, BacktestState>>(
    INITIAL_STRATEGY_STATE.backtestStateByBlock,
  );
  const [savedStrategies] = useState<SavedStrategy[]>([]);

  const [selectedDataId, setSelectedDataId] = useState<string | null>(INITIAL_SELECTED_DATA_ID);
  const [activeItem, setActiveItem] = useState<Section | null>('entry');
  const [isBatchBacktestOpen, setIsBatchBacktestOpen] = useState(false);
  const [lastBatchRunSummary, setLastBatchRunSummary] = useState<string | null>(null);
  const [strategyLimitNotice, setStrategyLimitNotice] = useState<string | null>(null);
  const [backtestParams, setBacktestParams] = useState<BatchBacktestParams>(
    INITIAL_STRATEGY_STATE.backtestParams,
  );
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(true);
  const [workspaceSyncNotice, setWorkspaceSyncNotice] = useState<string | null>(null);

  const viewportRefMap = useRef<Record<string, HTMLDivElement | null>>({});
  const selectedDataIdRef = useRef<string | null>(INITIAL_SELECTED_DATA_ID);
  const hasLoadedWorkspaceRef = useRef(false);
  const skipFirstAutoSaveRef = useRef(true);

  const selectedData = useMemo(
    () => dataBlocks.find((item) => item.id === selectedDataId) ?? null,
    [dataBlocks, selectedDataId],
  );
  const canUseSidebar = Boolean(selectedData && selectedData.mode === 'custom');
  const isSidebarOpen = canUseSidebar;
  const activeSection: Section | null = activeItem;
  const canvasZoom = 1;

  const effectiveStrategies = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(strategies).map(([dataId, map]) => [dataId, sanitizeBacktestOwnedLines(map)]),
      ) as Record<string, StrategyMap>,
    [strategies],
  );

  const canCreateDataBlock = dataBlocks.length < MAX_STRATEGY_COUNT;

  const visibleBlocks = dataBlocks;

  useEffect(() => {
    let isMounted = true;

    const loadWorkspace = async () => {
      setIsWorkspaceLoading(true);
      try {
        const workspace = await fetchStrategyWorkspace();
        if (!isMounted) return;

        const resolvedWorkspace = workspace ?? DEFAULT_STRATEGY_WORKSPACE;
        const loadedState = fromStrategyWorkspaceJson(resolvedWorkspace);
        setDataBlocks(loadedState.dataBlocks);
        setStrategies(loadedState.strategies);
        setBacktestStateByBlock(loadedState.backtestStateByBlock);
        setBacktestParams(loadedState.backtestParams);
        setSelectedDataId(loadedState.dataBlocks[0]?.id ?? null);
        setActiveItem('entry');
        setWorkspaceSyncNotice(
          workspace ? null : '저장된 전략이 없어 기본 워크스페이스를 불러왔습니다.',
        );
      } catch {
        if (!isMounted) return;
        setWorkspaceSyncNotice('워크스페이스를 불러오지 못해 기본 상태로 시작합니다.');
      } finally {
        if (!isMounted) return;
        hasLoadedWorkspaceRef.current = true;
        setIsWorkspaceLoading(false);
      }
    };

    void loadWorkspace();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hasLoadedWorkspaceRef.current || isWorkspaceLoading) {
      return;
    }
    if (skipFirstAutoSaveRef.current) {
      skipFirstAutoSaveRef.current = false;
      return;
    }

    const timeoutId = window.setTimeout(async () => {
      try {
        const payload = toStrategyWorkspaceJson({
          dataBlocks,
          strategies: effectiveStrategies,
          backtestStateByBlock,
          backtestParams,
        });
        await saveStrategyWorkspace(payload);
        setWorkspaceSyncNotice(null);
      } catch {
        setWorkspaceSyncNotice('변경사항 자동 저장에 실패했습니다.');
      }
    }, 800);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isWorkspaceLoading, dataBlocks, effectiveStrategies, backtestStateByBlock, backtestParams]);

  useEffect(() => {
    selectedDataIdRef.current = selectedDataId;
  }, [selectedDataId]);

  const setViewportRef = useCallback((dataId: string, el: HTMLDivElement | null) => {
    viewportRefMap.current[dataId] = el;
  }, []);

  const focusSectionInCanvas = useCallback((dataId: string, section: Section): boolean => {
    const viewport = viewportRefMap.current[dataId];
    const node = viewport?.querySelector(`[data-node-section="${section}"]`) as HTMLElement | null;
    if (!viewport || !node) return false;
    const targetLeft = node.offsetLeft * canvasZoom - (viewport.clientWidth - node.offsetWidth * canvasZoom) / 2;
    const targetTop = node.offsetTop * canvasZoom - (viewport.clientHeight - node.offsetHeight * canvasZoom) / 2;
    viewport.scrollTo({ left: Math.max(0, targetLeft), top: Math.max(0, targetTop), behavior: 'smooth' });
    return true;
  }, [canvasZoom]);

  const focusSectionInCanvasWithRetry = useCallback((dataId: string, section: Section, retries = 3) => {
    let remaining = retries;
    const tryFocus = () => {
      const didFocus = focusSectionInCanvas(dataId, section);
      if (didFocus || remaining <= 0) return;
      remaining -= 1;
      window.requestAnimationFrame(tryFocus);
    };
    tryFocus();
  }, [focusSectionInCanvas]);

  const createDataBlock = () => {
    const hasCreatingStrategy = dataBlocks.some((b) => !b.hasCompletedOnce);
    if (hasCreatingStrategy) {
      setStrategyLimitNotice('현재 생성 중인 전략을 먼저 완료해 주세요.');
      return;
    }

    if (selectedDataId) {
      const activeBlock = dataBlocks.find((b) => b.id === selectedDataId);
      if (activeBlock && !activeBlock.isCompleted) {
        completeStrategy(selectedDataId);
      }
    }

    if (!canCreateDataBlock) {
      setStrategyLimitNotice(`전략은 최대 ${MAX_STRATEGY_COUNT}개까지 생성할 수 있습니다.`);
      return;
    }
    const id = `strategy-${makeId()}`;
    const scope: DataScope = {
      universeMarkets: [...DEFAULT_UNIVERSE_MARKETS],
      sectorScope: { majors: [], minors: [] },
    };
    setDataBlocks((prev) => [
      ...prev,
      {
        id,
        name: summarizeDataScope(scope),
        summary: `Universe: ${scope.universeMarkets.join(', ')} · Rebalance: ${backtestParams.rebalanceCycle} · Max holdings: ${backtestParams.maxHoldings}`,
        strategyName: `새 전략 ${prev.length + 1}`,
        targetMode: 'universe',
        universeMarkets: scope.universeMarkets,
        targets: [],
        sectorScope: cloneSectorScope(scope.sectorScope),
        mode: 'custom',
        isCompleted: false,
        hasCompletedOnce: false,
        editingSection: null,
      },
    ]);
    setStrategies((prev) => ({ ...prev, [id]: emptyStrategy() }));
    setBacktestStateByBlock((prev) => ({ ...prev, [id]: 'none' }));
    window.requestAnimationFrame(() => {
      setSelectedDataId(id);
      setActiveItem('entry');
    });
  };

  const cancelStrategyCreation = (dataId: string) => {
    setDataBlocks((prev) => prev.filter((b) => b.id !== dataId));
    setStrategies((prev) => {
      const next = { ...prev };
      delete next[dataId];
      return next;
    });
    setBacktestStateByBlock((prev) => {
      const next = { ...prev };
      delete next[dataId];
      return next;
    });
    if (selectedDataId === dataId) {
      const remaining = dataBlocks.filter((b) => b.id !== dataId);
      if (remaining.length > 0) {
        setSelectedDataId(remaining[remaining.length - 1].id);
        setActiveItem(null);
      } else {
        setSelectedDataId(null);
        setActiveItem(null);
      }
    }
  };

  const applyTemplateLine = (dataId: string, section: Section, templateLine: string) => {
    const trimmed = templateLine.trim();
    if (!trimmed || isBacktestOwnedStrategyLine(trimmed)) return;
    const base = strategies[dataId] ?? emptyStrategy();
    if (base[section].includes(trimmed)) return;
    const nextSectionLines = [...base[section], trimmed];
    const next: StrategyMap = sanitizeBacktestOwnedLines({ ...base, [section]: nextSectionLines });
    setStrategies((prev) => ({ ...prev, [dataId]: next }));
  };

  const replaceTemplateLine = (dataId: string, section: Section, fromLine: string, toLine: string) => {
    const trimmed = toLine.trim();
    if (!trimmed || isBacktestOwnedStrategyLine(trimmed)) return;
    const base = strategies[dataId] ?? emptyStrategy();
    const currentLines = base[section];
    const fromIndex = currentLines.findIndex((line) => line === fromLine);
    if (fromIndex < 0) return;

    let nextSectionLines = [...currentLines];
    const alreadyExists = nextSectionLines.some((line, idx) => idx !== fromIndex && line === trimmed);
    if (alreadyExists) {
      nextSectionLines = nextSectionLines.filter((_, idx) => idx !== fromIndex);
    } else {
      nextSectionLines[fromIndex] = trimmed;
    }

    const next: StrategyMap = sanitizeBacktestOwnedLines({ ...base, [section]: nextSectionLines });
    setStrategies((prev) => ({ ...prev, [dataId]: next }));
  };

  const removeTemplateLine = useCallback((dataId: string, section: Section, targetLine: string) => {
    setStrategies((prev) => {
      const base = prev[dataId] ?? emptyStrategy();
      const nextSectionLines = base[section].filter((line) => line !== targetLine);
      const next: StrategyMap = sanitizeBacktestOwnedLines({ ...base, [section]: nextSectionLines });
      return { ...prev, [dataId]: next };
    });
    setDataBlocks((prev) =>
      prev.map((item) =>
        item.id === dataId
          ? {
              ...item,
              mode: 'custom',
              isCompleted: false,
              editingSection: section,
            }
          : item,
      ),
    );
    setSelectedDataId(dataId);
    setActiveItem(section);
    window.requestAnimationFrame(() => {
      focusSectionInCanvasWithRetry(dataId, section);
    });
  }, [focusSectionInCanvasWithRetry]);

  const completeStrategy = useCallback((dataId: string) => {
    const targetStrategy = strategies[dataId] ?? emptyStrategy();
    if (!isStrategyFullySelected(targetStrategy)) return;
    setDataBlocks((prev) =>
      prev.map((item) =>
        item.id === dataId
          ? {
              ...item,
              mode: 'preset',
              isCompleted: true,
              hasCompletedOnce: true,
              editingSection: null,
            }
          : item,
      ),
    );
  }, [strategies]);

  const updateStrategyName = (id: string, strategyName: string) => {
    setDataBlocks((prev) =>
      prev.map((block) =>
        block.id === id ? { ...block, strategyName, mode: 'custom', isCompleted: false, editingSection: null } : block,
      ),
    );
  };

  const updateDataSummary = (id: string, summary: string) => {
    setDataBlocks((prev) =>
      prev.map((block) =>
        block.id === id ? { ...block, summary, mode: 'custom', isCompleted: false, editingSection: null } : block,
      ),
    );
  };

  const updateDataScope = useCallback((id: string, scope: DataScope) => {
    setDataBlocks((prev) =>
      prev.map((block) =>
        block.id === id
          ? {
              ...block,
              targetMode: 'universe',
              universeMarkets: [...scope.universeMarkets],
              targets: [],
              sectorScope: cloneSectorScope(scope.sectorScope),
              name: summarizeDataScope(scope),
              mode: 'custom',
              isCompleted: false,
              editingSection: null,
            }
          : block,
      ),
    );
  }, []);

  const reopenEditMode = useCallback((dataId: string, section?: Section) => {
    setDataBlocks((prev) =>
      prev.map((item) =>
        item.id === dataId
          ? { ...item, mode: 'custom', isCompleted: false, editingSection: section ?? null }
          : item,
      ),
    );
    setSelectedDataId(dataId);
    setActiveItem((prev) => section ?? prev);
    if (!section) return;
    window.requestAnimationFrame(() => {
      focusSectionInCanvasWithRetry(dataId, section);
    });
  }, [focusSectionInCanvasWithRetry]);

  const enterEditMode = useCallback((dataId: string) => {
    setDataBlocks((prev) =>
      prev.map((item) =>
        item.id === dataId ? { ...item, mode: 'custom', isCompleted: false, editingSection: null } : item,
      ),
    );
    setSelectedDataId(dataId);
    setActiveItem(null);
  }, []);

  const applySavedStrategyToBlock = (dataId: string, savedId: string) => {
    const picked = savedStrategies.find((item) => item.id === savedId);
    if (!picked) return;
    setDataBlocks((prev) =>
      prev.map((item) =>
        item.id === dataId
          ? {
              ...item,
              strategyName: picked.name,
              summary: picked.description,
              targetMode: picked.targetMode,
              universeMarkets: [...picked.universeMarkets],
              targets: cloneTargets(picked.targets),
              sectorScope: cloneSectorScope(picked.sectorScope),
              savedStrategyId: picked.id,
              mode: 'custom',
              isCompleted: false,
              hasCompletedOnce: false,
              editingSection: null,
            }
          : item,
      ),
    );
    const normalized = toSingleLineStrategyMap(cloneStrategyMap(picked.strategy));
    setStrategies((prev) => ({ ...prev, [dataId]: sanitizeBacktestOwnedLines(normalized) }));
    setSelectedDataId(dataId);
  };

  const backtestTargets = useMemo(
    () =>
      dataBlocks
        .filter(
          (block) =>
            sections.some((section) => (effectiveStrategies[block.id] ?? emptyStrategy())[section].length > 0) &&
            hasConfiguredTargets(block),
        )
        .map((block) => ({
          id: block.id,
          label: block.strategyName || '전략',
          detail: `${serializeDataScope(block)} · ${(backtestStateByBlock[block.id] ?? 'none') === 'done' ? '완료' : '미실행'}`,
        })),
    [dataBlocks, effectiveStrategies, backtestStateByBlock],
  );

  const runBatchBacktest = async (targetId: string, params: BatchBacktestParams) => {
    if (!targetId) return;
    const target = backtestTargets.find((item) => item.id === targetId);
    if (!target) return;

    try {
      const result = await requestStrategyBacktest({
        strategyClientId: targetId,
        ...params,
      });

      setBacktestStateByBlock((prev) => ({
        ...prev,
        [targetId]: 'done',
      }));
      setBacktestParams(params);
      setLastBatchRunSummary(
        `요청 완료: ${target.label} · 상태 ${result.status} · 요청ID ${result.requestId}`,
      );
      setIsBatchBacktestOpen(false);
    } catch {
      setLastBatchRunSummary('백테스트 요청에 실패했습니다.');
    }
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-[#f4f6fb]">
      <StrategyBuilderTopBar
        batchTargetCount={backtestTargets.length}
        strategyCount={dataBlocks.length}
        maxStrategyCount={MAX_STRATEGY_COUNT}
        canCreateDataBlock={canCreateDataBlock}
        onOpenBatchBacktest={() => setIsBatchBacktestOpen(true)}
        onCreateDataBlock={createDataBlock}
        strategyLimitNotice={strategyLimitNotice}
        lastBatchRunSummary={lastBatchRunSummary}
      />
      {workspaceSyncNotice && (
        <div className="border-b border-blue-200 bg-blue-50 px-5 py-2 text-xs font-medium text-blue-700">
          {workspaceSyncNotice}
        </div>
      )}
      {isWorkspaceLoading && (
        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-2 text-xs font-medium text-zinc-600">
          전략 워크스페이스를 불러오는 중...
        </div>
      )}

      <StrategyBuilderWorkspace
        boardProps={{
          visibleBlocks,
          strategies: effectiveStrategies,
          selectedDataId,
          isSidebarOpen,
          activeSection,
          canvasZoom,
          setSelectedDataId,
          setActiveSection: (section, options) => {
            setActiveItem(section);
            if (!section || options?.skipAutoFocus) return;
            window.requestAnimationFrame(() => {
              const currentDataId = selectedDataIdRef.current;
              if (!currentDataId) return;
              focusSectionInCanvasWithRetry(currentDataId, section);
            });
          },
          updateStrategyName,
          updateDataSummary,
          updateDataScope,
          onEnterEditMode: enterEditMode,
          onCompleteStrategy: completeStrategy,
          onCancelStrategy: cancelStrategyCreation,
          onDeleteStrategy: cancelStrategyCreation,
          savedStrategies,
          applySavedStrategy: applySavedStrategyToBlock,
          filterTemplateOptionsBySection,
          onApplyTemplateLine: applyTemplateLine,
          onReplaceTemplateLine: replaceTemplateLine,
          onRemoveTemplateLine: removeTemplateLine,
          onReopenEditMode: reopenEditMode,
          setViewportRef,
        }}
      />
      <StrategyBatchBacktestModal
        isOpen={isBatchBacktestOpen}
        targets={backtestTargets}
        initialParams={backtestParams}
        onClose={() => setIsBatchBacktestOpen(false)}
        onRun={runBatchBacktest}
      />
    </div>
  );
}
