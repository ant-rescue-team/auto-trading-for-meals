'use client';

import { AlertTriangle, CheckCircle, OctagonX, X } from 'lucide-react';
import { StopType } from '../hooks/useTradingControl';

interface StopModalProps {
  onClose: () => void;
  /** 중단 방식: 'market' = 시장가 즉시 전량 매도, 'sequential' = 전략 로직에 따라 순차 청산 */
  onStop: (type: StopType) => void;
}

export function StopModal({ onClose, onStop }: StopModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-md rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <OctagonX className="h-5 w-5 text-[#dc2626]" />
            <h3 className="text-base font-bold text-zinc-900">자동매매 전체 중단</h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4">
          <p className="mb-4 text-sm text-zinc-500">자동매매를 중단하는 방식을 선택해주세요.</p>
          <div className="flex flex-col gap-3">
            {/* 시장가 즉시 매도 */}
            <button
              onClick={() => onStop('market')}
              className="flex flex-col gap-2 rounded-xl border-2 border-[#dc2626]/30 bg-[#dc2626]/5 p-4 text-left transition-all hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#dc2626]/15">
                  <AlertTriangle className="h-4 w-4 text-[#dc2626]" />
                </div>
                <span className="font-semibold text-[#dc2626]">모든 종목 시장가 매도</span>
              </div>
              <p className="pl-10 text-xs text-zinc-500">
                즉시 모든 종목을 시장가로 매도하고 종료합니다.
              </p>
            </button>

            {/* 순차 청산 */}
            <button
              onClick={() => onStop('sequential')}
              className="flex flex-col gap-2 rounded-xl border-2 border-[#16a34a]/30 bg-[#16a34a]/5 p-4 text-left transition-all hover:border-[#16a34a]/50 hover:bg-[#16a34a]/10"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#16a34a]/15">
                  <CheckCircle className="h-4 w-4 text-[#16a34a]" />
                </div>
                <span className="font-semibold text-[#16a34a]">순차적 청산</span>
              </div>
              <p className="pl-10 text-xs text-zinc-500">
                전략 매도 로직에 따라 안정적으로 종료합니다.
              </p>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-zinc-100 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
