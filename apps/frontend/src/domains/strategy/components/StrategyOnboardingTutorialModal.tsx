import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sectionMeta, sections } from '@/domains/strategy/constants';
import { FilterSectionPolicyJson, FilterTemplateOption, Section } from '@/domains/strategy/types';

type StrategyOnboardingTutorialModalProps = {
  isOpen: boolean;
  activeSection: Section | null;
  isStrategyPrepared: boolean;
  selectedSectionCounts: Record<Section, number>;
  filterOptionsBySection: Record<Section, FilterTemplateOption[]>;
  sectionPolicies: Record<Section, FilterSectionPolicyJson>;
  onMoveToSection: (section: Section) => void;
  onClose: () => void;
};

type TutorialStep = {
  id: string;
  type: 'section' | 'action';
  selector: string;
  section?: Section;
  title: string;
  actionLabel: string;
  helpText: string;
  requiresTargetVisible?: boolean;
};

type TargetRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const TOOLTIP_WIDTH = 320;
const TOOLTIP_GAP = 12;
const EDGE_GAP = 12;
const SPOTLIGHT_PADDING = 8;
const TOOLTIP_ESTIMATED_HEIGHT = 360;
const CREATE_BUTTON_SELECTOR = '[data-tutorial-id="strategy-create-button"]';
const ACTIVE_STRATEGY_SELECTOR = '[data-tutorial-id="strategy-card-primary"]';
const BUY_PRIORITY_BUTTON_SELECTOR = '[data-tutorial-id="strategy-buy-priority-button"]';
const BUY_PRIORITY_SUBMIT_SELECTOR = '[data-tutorial-id="strategy-buy-priority-submit"]';
const SCOPE_COMPLETE_SELECTOR = '[data-tutorial-id="strategy-scope-complete"]';
const BACKTEST_BUTTON_SELECTOR = '[data-tutorial-id="strategy-backtest-button"]';
const getSectionNextButtonSelector = (section: Section) =>
  `[data-tutorial-id="strategy-section-next-${section}"]`;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const isSelectorVisible = (selector: string) => {
  if (typeof document === 'undefined') return false;
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLElement)) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const getSelectableRange = (policy?: FilterSectionPolicyJson) => ({
  min: policy?.minSelectable ?? 0,
  max: policy?.maxSelectable ?? Number.MAX_SAFE_INTEGER,
});

const SECTION_PURPOSE: Record<Section, string> = {
  universe: '유동성·가격·상장기간 기준으로 매매 어려운 종목을 제외합니다.',
  entry: '진입 타이밍 신호를 고르는 단계입니다.',
  regime: '시장 환경이 불리할 때 진입을 줄이는 단계입니다.',
  sizing: '종목당 리스크/비중 한도를 제어하는 단계입니다.',
  exit: '손절/청산 조건을 정해 손익을 관리하는 단계입니다.',
};

export function StrategyOnboardingTutorialModal({
  isOpen,
  activeSection,
  isStrategyPrepared,
  selectedSectionCounts,
  filterOptionsBySection,
  sectionPolicies,
  onMoveToSection,
  onClose,
}: StrategyOnboardingTutorialModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const highlightedElementsRef = useRef<HTMLElement[]>([]);

  const steps = useMemo<TutorialStep[]>(
    () => [
      ...sections.map((section) => ({
        id: `section-${section}`,
        type: 'section' as const,
        section,
        selector: `[data-tutorial-id="strategy-section-${section}"]`,
        title: `${sectionMeta[section].label} 선택`,
        actionLabel: `${sectionMeta[section].label} 필터를 선택하세요`,
        helpText: SECTION_PURPOSE[section],
      })),
      {
        id: 'buy-priority-modal',
        type: 'action' as const,
        selector: '[data-tutorial-id="strategy-buy-priority-modal"]',
        title: '우선순위 설정',
        actionLabel: '1순위/2순위를 확인하고 저장하세요',
        helpText: '우선순위를 저장하면 전략 후보 정렬 기준이 확정됩니다.',
        requiresTargetVisible: true,
      },
      {
        id: 'scope-modal',
        type: 'action' as const,
        selector: '[data-tutorial-id="strategy-scope-modal"]',
        title: '종목/업종 선택',
        actionLabel: '유니버스/업종 범위를 지정한 뒤 완료하세요',
        helpText: '범위가 좁을수록 신호는 정밀해지고, 넓을수록 기회가 늘어납니다.',
        requiresTargetVisible: true,
      },
      {
        id: 'backtest-trigger',
        type: 'action' as const,
        selector: '[data-tutorial-id="strategy-backtest-button"]',
        title: '백테스트 열기',
        actionLabel: '상단 백테스트 버튼을 눌러 실행창을 여세요',
        helpText: '전략 저장이 완료되어야 실행 대상에 포함됩니다.',
      },
      {
        id: 'backtest-step-strategy',
        type: 'action' as const,
        selector: '[data-tutorial-id="strategy-backtest-modal"]',
        title: '백테스트 - 전략 선택',
        actionLabel: '실행할 전략을 선택하세요',
        helpText: '백테스트를 실행할 전략을 목록에서 선택합니다.',
        requiresTargetVisible: true,
      },
      {
        id: 'backtest-step-period',
        type: 'action' as const,
        selector: '[data-tutorial-id="strategy-backtest-modal"]',
        title: '백테스트 - 기간 설정',
        actionLabel: '투자 시작일과 검증 기간을 설정하세요',
        helpText: '시작일과 기간(안정 5년 / 빠른 1년)을 선택합니다.',
        requiresTargetVisible: true,
      },
      {
        id: 'backtest-step-options',
        type: 'action' as const,
        selector: '[data-tutorial-id="strategy-backtest-modal"]',
        title: '백테스트 - 실행 옵션',
        actionLabel: '금액, 리밸런싱, 비용을 확인하고 실행하세요',
        helpText: '모든 옵션을 확인한 후 실행 버튼을 눌러 백테스트를 시작합니다.',
        requiresTargetVisible: true,
      },
    ],
    [],
  );

  const safeStepIndex = Math.min(stepIndex, Math.max(steps.length - 1, 0));
  const currentStep = steps[safeStepIndex];
  const tutorialTargetSelector = isStrategyPrepared
    ? currentStep.selector
    : CREATE_BUTTON_SELECTOR;
  const currentSection =
    currentStep.type === 'section' ? (currentStep.section as Section) : null;

  const sectionRange = currentSection ? getSelectableRange(sectionPolicies[currentSection]) : null;
  const selectedCount = currentSection ? selectedSectionCounts[currentSection] ?? 0 : 0;
  const isSectionSatisfied = Boolean(
    currentSection &&
      sectionRange &&
      selectedCount >= sectionRange.min &&
      selectedCount <= sectionRange.max,
  );
  const sectionTemplates = currentSection ? filterOptionsBySection[currentSection] ?? [] : [];

  const currentSectionIndex = currentSection ? sections.indexOf(currentSection) : -1;
  const nextSection = currentSectionIndex >= 0 ? sections[currentSectionIndex + 1] : undefined;
  const targetVisible = Boolean(targetRect);
  const nextStep = steps[safeStepIndex + 1];
  const buyPriorityModalStepIndex = steps.findIndex((step) => step.id === 'buy-priority-modal');
  const scopeModalStepIndex = steps.findIndex((step) => step.id === 'scope-modal');
  const isNextStepTargetVisible = (() => {
    if (!nextStep?.requiresTargetVisible) return true;
    return isSelectorVisible(nextStep.selector);
  })();

  const clearTargetStyles = () => {
    if (highlightedElementsRef.current.length === 0) return;
    highlightedElementsRef.current.forEach((element) => {
      element.classList.remove('tutorial-target-emphasis');
    });
    highlightedElementsRef.current = [];
  };

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      setTargetRect(null);
      return;
    }

    const updateTargetRect = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      const element = document.querySelector(tutorialTargetSelector);
      if (!(element instanceof HTMLElement)) {
        setTargetRect(null);
        return;
      }
      const raw = element.getBoundingClientRect();
      if (raw.width <= 0 || raw.height <= 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: clamp(raw.top - SPOTLIGHT_PADDING, 0, window.innerHeight),
        left: clamp(raw.left - SPOTLIGHT_PADDING, 0, window.innerWidth),
        width: clamp(raw.width + SPOTLIGHT_PADDING * 2, 0, window.innerWidth),
        height: clamp(raw.height + SPOTLIGHT_PADDING * 2, 0, window.innerHeight),
      });
    };

    updateTargetRect();
    const onResize = () => updateTargetRect();
    const onScroll = () => updateTargetRect();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [isOpen, stepIndex, tutorialTargetSelector]);

  useEffect(() => {
    if (!isOpen) {
      clearTargetStyles();
      return;
    }
    clearTargetStyles();

    const selectors = [tutorialTargetSelector];
    if (isStrategyPrepared) {
      selectors.push(ACTIVE_STRATEGY_SELECTOR);
    }
    // 백테스트 열기 단계에서 백테스트 버튼도 하이라이트
    if (currentStep.id === 'backtest-trigger') {
      selectors.push(BACKTEST_BUTTON_SELECTOR);
    }

    const uniqueSelectors = [...new Set(selectors)];
    const highlighted = uniqueSelectors
      .map((selector) => document.querySelector(selector))
      .filter((element): element is HTMLElement => element instanceof HTMLElement);

    highlighted.forEach((element) => element.classList.add('tutorial-target-emphasis'));
    highlightedElementsRef.current = highlighted;
    return clearTargetStyles;
  }, [isOpen, isStrategyPrepared, tutorialTargetSelector, currentStep.id]);

  useEffect(() => {
    if (!isOpen || !isStrategyPrepared || !activeSection) return;
    if (currentStep.type !== 'section') return;
    const syncedIndex = steps.findIndex(
      (step) => step.type === 'section' && step.section === activeSection,
    );
    if (syncedIndex >= 0 && syncedIndex !== stepIndex) {
      setStepIndex(syncedIndex);
    }
  }, [activeSection, currentStep.type, isOpen, isStrategyPrepared, stepIndex, steps]);

  useEffect(() => {
    if (!isOpen || !isStrategyPrepared) return;
    if (currentStep.id !== 'backtest-trigger') return;
    const backtestButton = document.querySelector(BACKTEST_BUTTON_SELECTOR);
    if (!(backtestButton instanceof HTMLElement)) return;

    const moveToNextStep = () => {
      window.requestAnimationFrame(() => {
        setStepIndex((prev) => {
          const safePrev = Math.min(prev, steps.length - 1);
          if (steps[safePrev]?.id !== 'backtest-trigger') return prev;
          return Math.min(safePrev + 1, steps.length - 1);
        });
      });
    };

    backtestButton.addEventListener('click', moveToNextStep);
    return () => backtestButton.removeEventListener('click', moveToNextStep);
  }, [currentStep.id, isOpen, isStrategyPrepared, steps]);

  // 백테스트 모달 내부 단계 자동 이동: 백테스트 모달의 "다음" 버튼 클릭 감지
  useEffect(() => {
    if (!isOpen || !isStrategyPrepared) return;
    const backtestStepMap: Record<string, number> = {
      'backtest-step-strategy': 0,
      'backtest-step-period': 1,
      'backtest-step-options': 2,
    };
    const expectedModalStep = backtestStepMap[currentStep.id];
    if (expectedModalStep === undefined) return;

    // 백테스트 모달 내부의 스텝 버튼을 클릭해서 해당 스텝으로 이동시킴
    const modalEl = document.querySelector('[data-tutorial-id="strategy-backtest-modal"]');
    if (!modalEl) return;
    const stepButtons = modalEl.querySelectorAll('.grid.grid-cols-3 button');
    if (stepButtons[expectedModalStep] instanceof HTMLButtonElement) {
      stepButtons[expectedModalStep].click();
    }
  }, [currentStep.id, isOpen, isStrategyPrepared]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    setIsDetailOpen(false);
  }, [stepIndex]);

  if (!isOpen) return null;

  const goPrev = () => {
    if (safeStepIndex <= 0) return;
    const prevIndex = safeStepIndex - 1;
    const prevStep = steps[prevIndex];
    setStepIndex(prevIndex);
    if (isStrategyPrepared && prevStep.type === 'section' && prevStep.section) {
      onMoveToSection(prevStep.section);
    }
  };

  const goToSectionStep = (section: Section) => {
    const index = steps.findIndex((step) => step.type === 'section' && step.section === section);
    if (index >= 0) setStepIndex(index);
  };

  const handlePrimaryAction = () => {
    if (!isStrategyPrepared) return;

    if (currentStep.type === 'section') {
      if (activeSection !== currentSection) {
        onMoveToSection(currentSection as Section);
        return;
      }
      if (!isSectionSatisfied) return;

      const sectionNextButton = document.querySelector(
        getSectionNextButtonSelector(currentSection as Section),
      );
      if (sectionNextButton instanceof HTMLButtonElement && !sectionNextButton.disabled) {
        sectionNextButton.click();
        if (nextSection) {
          goToSectionStep(nextSection);
          return;
        }
        if (buyPriorityModalStepIndex >= 0) {
          setStepIndex(buyPriorityModalStepIndex);
          return;
        }
        setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
        return;
      }

      if (nextSection) {
        onMoveToSection(nextSection);
        goToSectionStep(nextSection);
        return;
      }

      const buyPriorityButton = document.querySelector(BUY_PRIORITY_BUTTON_SELECTOR);
      if (buyPriorityButton instanceof HTMLElement) {
        buyPriorityButton.click();
      }
      if (buyPriorityModalStepIndex >= 0) {
        setStepIndex(buyPriorityModalStepIndex);
        return;
      }
      setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
      return;
    }

    if (currentStep.requiresTargetVisible && !targetVisible) {
      return;
    }

    if (currentStep.id === 'buy-priority-modal') {
      const submitButton = document.querySelector(BUY_PRIORITY_SUBMIT_SELECTOR);
      if (submitButton instanceof HTMLButtonElement && !submitButton.disabled) {
        submitButton.click();
        window.requestAnimationFrame(() => {
          if (scopeModalStepIndex >= 0) {
            setStepIndex(scopeModalStepIndex);
            return;
          }
          setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
        });
      }
      return;
    }

    if (currentStep.id === 'scope-modal') {
      const completeButton = document.querySelector(SCOPE_COMPLETE_SELECTOR);
      if (completeButton instanceof HTMLButtonElement && !completeButton.disabled) {
        completeButton.click();
        window.requestAnimationFrame(() => {
          setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
        });
      }
      return;
    }

    if (currentStep.id === 'backtest-trigger' && !isNextStepTargetVisible) {
      return;
    }

    // 백테스트 모달 내부 단계 전환
    if (currentStep.id === 'backtest-step-strategy' || currentStep.id === 'backtest-step-period') {
      // 백테스트 모달 내부의 "다음" 버튼을 클릭
      const modalEl = document.querySelector('[data-tutorial-id="strategy-backtest-modal"]');
      if (modalEl) {
        // 모달 하단의 "다음" 버튼 찾기
        const allButtons = modalEl.querySelectorAll('button');
        for (const btn of allButtons) {
          if (btn.textContent?.trim() === '다음' && !btn.disabled) {
            btn.click();
            break;
          }
        }
      }
      setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
      return;
    }

    if (!nextStep) {
      onClose();
      return;
    }

    if (nextStep.type === 'section' && nextStep.section) {
      onMoveToSection(nextStep.section);
    }
    setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
  };

  const primaryActionLabel = (() => {
    if (!isStrategyPrepared) return '전략 생성 버튼을 직접 클릭하세요';

    if (currentStep.type === 'section') {
      if (activeSection !== currentSection) return '이 단계로 이동';
      if (!isSectionSatisfied) {
        const minNeed = sectionRange ? Math.max(1, sectionRange.min) : 1;
        return `${minNeed}개 이상 선택하면 다음`;
      }
      if (nextSection) return `다음: ${sectionMeta[nextSection].code} 설정`;
      return '다음 단계';
    }

    if (currentStep.id === 'backtest-trigger' && !isNextStepTargetVisible) {
      return '먼저 백테스트 버튼으로 실행창을 열어 주세요';
    }

    if (currentStep.requiresTargetVisible && !targetVisible) {
      return '먼저 해당 창/버튼을 열어 주세요';
    }
    if (!nextStep) return '튜토리얼 완료';
    return nextStep.type === 'section' && nextStep.section
      ? `다음: ${sectionMeta[nextStep.section].code} 설정`
      : '다음 단계';
  })();

  const primaryDisabled = (() => {
    if (!isStrategyPrepared) return true;
    if (currentStep.type === 'section') {
      return activeSection === currentSection && !isSectionSatisfied;
    }
    if (currentStep.id === 'backtest-trigger') {
      return !isNextStepTargetVisible;
    }
    return Boolean(currentStep.requiresTargetVisible && !targetVisible);
  })();

  const headline = (() => {
    if (!isStrategyPrepared) return '먼저 전략 생성 버튼을 눌러 주세요';
    if (currentStep.type === 'section' && sectionRange) {
      const maxText = Number.isFinite(sectionRange.max) ? String(sectionRange.max) : '∞';
      return `필터 ${sectionRange.min}~${maxText}개를 선택하세요`;
    }
    return currentStep.actionLabel;
  })();

  const subtitle = (() => {
    if (!isStrategyPrepared) return '전략 생성 버튼 옆에서 바로 다음 가이드를 이어서 진행합니다.';
    return currentStep.helpText;
  })();

  const statusSummary = (() => {
    if (!isStrategyPrepared || currentStep.type !== 'section' || !sectionRange) return '';
    const maxText = Number.isFinite(sectionRange.max) ? String(sectionRange.max) : '∞';
    const status = isSectionSatisfied ? '조건 충족 · 다음 단계 가능' : '아직 조건 미충족';
    return `현재 선택 ${selectedCount}개 / 권장 ${sectionRange.min}~${maxText}개 · ${status}`;
  })();

  const tooltipStyle = (() => {
    const viewportWidth = viewport.width > 0 ? viewport.width : 1200;
    const viewportHeight = viewport.height > 0 ? viewport.height : 800;
    const baseWidth = currentStep.id === 'backtest-trigger' ? 420 : TOOLTIP_WIDTH;
    const width = Math.min(baseWidth, Math.max(280, viewportWidth - EDGE_GAP * 2));
    const estimatedHeight = isDetailOpen ? TOOLTIP_ESTIMATED_HEIGHT + 80 : TOOLTIP_ESTIMATED_HEIGHT;

    if (!targetRect) {
      return {
        left: clamp(viewportWidth / 2 - width / 2, EDGE_GAP, viewportWidth - width - EDGE_GAP),
        top: Math.max(EDGE_GAP, viewportHeight * 0.14),
        width,
      };
    }

    const fitsInViewport = (left: number, top: number) =>
      left >= EDGE_GAP &&
      top >= EDGE_GAP &&
      left + width <= viewportWidth - EDGE_GAP &&
      top + estimatedHeight <= viewportHeight - EDGE_GAP;

    const overlapsTarget = (left: number, top: number) =>
      !(left + width <= targetRect.left ||
        left >= targetRect.left + targetRect.width ||
        top + estimatedHeight <= targetRect.top ||
        top >= targetRect.top + targetRect.height);

    const verticalAlignedTop = clamp(
      targetRect.top + targetRect.height / 2 - estimatedHeight / 2,
      EDGE_GAP,
      viewportHeight - estimatedHeight - EDGE_GAP,
    );
    const centeredLeft = clamp(
      targetRect.left + targetRect.width / 2 - width / 2,
      EDGE_GAP,
      viewportWidth - width - EDGE_GAP,
    );

    // exit 섹션(5번째 단계)에서는 왼쪽 배치를 우선하여 겹침 방지
    const isExitSection = currentStep.type === 'section' && currentStep.section === 'exit';
    const candidates = isExitSection
      ? [
          {
            left: targetRect.left - width - TOOLTIP_GAP,
            top: verticalAlignedTop,
          },
          {
            left: centeredLeft,
            top: targetRect.top - estimatedHeight - TOOLTIP_GAP,
          },
          {
            left: targetRect.left + targetRect.width + TOOLTIP_GAP,
            top: verticalAlignedTop,
          },
          {
            left: centeredLeft,
            top: targetRect.top + targetRect.height + TOOLTIP_GAP,
          },
        ]
      : [
          {
            left: targetRect.left + targetRect.width + TOOLTIP_GAP,
            top: verticalAlignedTop,
          },
          {
            left: targetRect.left - width - TOOLTIP_GAP,
            top: verticalAlignedTop,
          },
          {
            left: centeredLeft,
            top: targetRect.top + targetRect.height + TOOLTIP_GAP,
          },
          {
            left: centeredLeft,
            top: targetRect.top - estimatedHeight - TOOLTIP_GAP,
          },
        ];

    const best = candidates.find(
      (candidate) =>
        fitsInViewport(candidate.left, candidate.top) &&
        !overlapsTarget(candidate.left, candidate.top),
    );
    if (best) {
      return { left: best.left, top: best.top, width };
    }

    return {
      left: clamp(viewportWidth - width - EDGE_GAP, EDGE_GAP, viewportWidth - width - EDGE_GAP),
      top: EDGE_GAP,
      width,
    };
  })();

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-[75] bg-zinc-950/40" />
      <div className="pointer-events-none fixed inset-0 z-[110]">
      <div className="pointer-events-auto absolute z-[111]" style={{ left: tooltipStyle.left, top: tooltipStyle.top, width: tooltipStyle.width, minWidth: tooltipStyle.width }}>
        <div
          className="overflow-hidden rounded-xl border border-zinc-200 bg-white p-3 shadow-lg"
          style={{ minWidth: tooltipStyle.width }}
        >
          <div className="text-[11px] font-semibold text-zinc-500">
            {safeStepIndex + 1} / {steps.length}
          </div>
          <h2 className="mt-1 text-sm font-bold text-zinc-900">{currentStep.title}</h2>
          <p className="mt-1 text-sm font-semibold text-zinc-900">{headline}</p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600">{subtitle}</p>

          {currentStep.type === 'section' && isStrategyPrepared && (
            <div className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] font-medium text-emerald-800">
              {statusSummary}
            </div>
          )}

          {currentStep.type === 'section' && isStrategyPrepared && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setIsDetailOpen((prev) => !prev)}
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
              >
                {isDetailOpen ? '자세히 닫기' : '자세히 보기'}
              </button>
              {isDetailOpen && (
                <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-zinc-200 bg-zinc-50 p-2">
                  {sectionTemplates.length === 0 && (
                    <div className="text-[11px] text-zinc-500">필터 상세 설명 데이터가 없습니다.</div>
                  )}
                  {sectionTemplates.map((template) => (
                    <div
                      key={template.id}
                      className="rounded border border-zinc-200 bg-white px-2 py-1.5"
                    >
                      <div className="text-[11px] font-semibold text-zinc-900">
                        {template.summaryName}
                      </div>
                      <div className="mt-0.5 text-[10px] leading-relaxed text-zinc-600">
                        {template.detailDescription}
                      </div>
                      {template.effectDescription && (
                        <div className="mt-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[10px] font-medium leading-relaxed text-emerald-700">
                          기대효과: {template.effectDescription}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              종료
            </button>
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={safeStepIndex === 0}
                className="shrink-0 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 disabled:opacity-45"
              >
                이전
              </button>
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={primaryDisabled}
                className="max-w-full min-w-0 rounded-md bg-[var(--color-oatmeal-brown)] px-2.5 py-1.5 text-center text-xs leading-tight font-semibold break-keep whitespace-normal text-white hover:bg-[#6b5f42] disabled:opacity-45"
              >
                {primaryActionLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </>
  );
}
