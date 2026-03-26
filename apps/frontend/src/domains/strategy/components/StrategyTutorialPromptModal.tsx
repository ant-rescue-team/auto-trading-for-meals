import React from 'react';

type StrategyTutorialPromptModalProps = {
  isOpen: boolean;
  isSubmitting: boolean;
  onYes: () => void;
  onNo: () => void;
};

export function StrategyTutorialPromptModal({
  isOpen,
  isSubmitting,
  onYes,
  onNo,
}: StrategyTutorialPromptModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-zinc-900/55 px-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl">
        <h2 className="text-lg font-bold text-zinc-900">튜토리얼을 보시겠습니까?</h2>
        <p className="mt-2 text-sm text-zinc-600">
          전략/백테스트 필터 설명을 한 번에 확인할 수 있습니다.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onNo}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
          >
            아니오
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onYes}
            className="rounded-lg bg-[var(--color-oatmeal-brown)] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6b5f42] disabled:opacity-60"
          >
            예
          </button>
        </div>
      </div>
    </div>
  );
}
