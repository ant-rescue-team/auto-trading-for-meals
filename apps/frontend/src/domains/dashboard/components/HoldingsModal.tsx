'use client';

import { X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Holding } from '../types';
import { UP_COLOR, DOWN_COLOR } from '../constants';

interface HoldingsModalProps {
  strategyName: string;
  holdings: Holding[];
  onClose: () => void;
}

export function HoldingsModal({ strategyName, holdings, onClose }: HoldingsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        style={{ maxHeight: 'min(720px, 90vh)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-zinc-900">보유 종목 전체</h3>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
              {holdings.length}종목
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-zinc-400 sm:block">{strategyName}</span>
            <button
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 테이블 */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-zinc-100">
                <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500">종목</th>
                <th className="px-3 py-3 text-right text-xs font-semibold text-zinc-500">수량</th>
                <th className="px-3 py-3 text-right text-xs font-semibold text-zinc-500">평균가</th>
                <th className="px-3 py-3 text-right text-xs font-semibold text-zinc-500">현재가</th>
                <th className="px-3 py-3 text-right text-xs font-semibold text-zinc-500">
                  평가금액
                </th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500">손익률</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => {
                const marketValue = h.currentPrice * h.qty;
                return (
                  <tr
                    key={h.code}
                    className="border-b border-zinc-50 last:border-0 odd:bg-zinc-50/30 hover:bg-zinc-50/60"
                  >
                    <td className="px-5 py-3.5">
                      <p className="text-sm font-bold text-zinc-900">{h.name}</p>
                      <p className="font-mono text-[10px] text-zinc-400">{h.code}</p>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-sm text-zinc-700">
                      {h.qty.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-sm text-zinc-500">
                      {Math.round(h.avgPrice).toLocaleString()}원
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-sm text-zinc-700">
                      {Math.round(h.currentPrice).toLocaleString()}원
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-sm font-bold text-zinc-900">
                      {Math.round(marketValue).toLocaleString()}원
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className="inline-flex items-center gap-0.5 font-mono text-sm font-bold"
                        style={{ color: h.pnl >= 0 ? UP_COLOR : DOWN_COLOR }}
                      >
                        {h.pnl >= 0 ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {h.pnl >= 0 ? '+' : ''}
                        {h.pnl.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 푸터: 합계 */}
        <div className="flex shrink-0 items-center justify-between border-t border-zinc-100 bg-zinc-50 px-5 py-3">
          <span className="text-xs text-zinc-500">총 평가금액</span>
          <span className="font-mono text-sm font-bold text-zinc-800">
            {Math.round(
              holdings.reduce((sum, h) => sum + h.currentPrice * h.qty, 0),
            ).toLocaleString()}
            원
          </span>
        </div>
      </div>
    </div>
  );
}
