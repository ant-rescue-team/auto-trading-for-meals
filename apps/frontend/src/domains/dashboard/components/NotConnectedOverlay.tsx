'use client';

import { Link } from 'lucide-react';

interface NotConnectedOverlayProps {
  onConnect: () => void;
}

export function NotConnectedOverlay({ onConnect }: NotConnectedOverlayProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/70 backdrop-blur-sm">
      <div className="mx-4 flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xl">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
          <Link className="h-8 w-8 text-zinc-400" />
        </div>
        <div className="text-center">
          <h3 className="mb-2 text-lg font-bold text-zinc-900">증권사 계좌 연동이 필요합니다</h3>
          <p className="text-sm text-zinc-500">
            자동매매 기능을 사용하려면 먼저 증권사 계좌를 연동해주세요.
          </p>
        </div>
        <button
          onClick={onConnect}
          className="w-full rounded-lg bg-[var(--color-oatmeal-brown)] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6b5f42]"
        >
          계좌 연동하러 가기
        </button>
      </div>
    </div>
  );
}
