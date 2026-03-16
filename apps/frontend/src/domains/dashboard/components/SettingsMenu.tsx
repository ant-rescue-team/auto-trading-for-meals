'use client';

import { useState } from 'react';
import { Settings, FlaskConical, RefreshCcw, ExternalLink, OctagonX } from 'lucide-react';

interface SettingsMenuProps {
  isTrading: boolean;
  onStop: () => void;
}

export function SettingsMenu({ isTrading, onStop }: SettingsMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((p) => !p)}
        className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
      >
        <Settings className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute top-10 right-0 z-20 w-48 rounded-xl border border-zinc-200 bg-white py-1 shadow-xl">
            <button
              disabled={isTrading}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-40"
              onClick={() => setOpen(false)}
            >
              <FlaskConical className="h-4 w-4" />
              <span>전략 변경</span>
              {isTrading && <span className="ml-auto text-[10px] text-zinc-400">정지 후 변경</span>}
            </button>
            <button
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-50"
              onClick={() => setOpen(false)}
            >
              <RefreshCcw className="h-4 w-4" />
              <span>새로고침</span>
            </button>
            <button
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-50"
              onClick={() => setOpen(false)}
            >
              <ExternalLink className="h-4 w-4" />
              <span>상세 설정</span>
            </button>
            <div className="my-1 border-t border-zinc-100" />
            <button
              disabled={!isTrading}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#dc2626] transition-colors hover:bg-[#dc2626]/5 disabled:opacity-40"
              onClick={() => {
                onStop();
                setOpen(false);
              }}
            >
              <OctagonX className="h-4 w-4" />
              <span>전체 중단</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
