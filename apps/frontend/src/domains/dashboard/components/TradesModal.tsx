'use client';

import { X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Trade } from '../types';
import { UP_COLOR, DOWN_COLOR } from '../constants';

interface TradesModalProps {
  strategyName: string;
  trades: Trade[];
  onClose: () => void;
}

export function TradesModal({ strategyName, trades, onClose }: TradesModalProps) {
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
            <h3 className="text-base font-bold text-zinc-900">최근 거래 전체</h3>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
              {trades.length}건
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

        {/* 거래 목록 */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-zinc-100">
                <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500">시각</th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-zinc-500">구분</th>
                <th className="px-3 py-3 text-left text-xs font-semibold text-zinc-500">종목</th>
                <th className="px-3 py-3 text-right text-xs font-semibold text-zinc-500">단가</th>
                <th className="px-3 py-3 text-right text-xs font-semibold text-zinc-500">수량</th>
                <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500">손익률</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((trade, i) => (
                <tr
                  key={i}
                  className="border-b border-zinc-50 last:border-0 odd:bg-zinc-50/20 hover:bg-zinc-50/60"
                >
                  <td className="px-5 py-3.5 font-mono text-xs text-zinc-500">{trade.time}</td>
                  <td className="px-3 py-3.5">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        background: trade.type === 'BUY' ? `${UP_COLOR}18` : `${DOWN_COLOR}18`,
                        color: trade.type === 'BUY' ? UP_COLOR : DOWN_COLOR,
                      }}
                    >
                      {trade.type === 'BUY' ? (
                        <ArrowDownRight className="h-2.5 w-2.5" />
                      ) : (
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      )}
                      {trade.type === 'BUY' ? '매수' : '매도'}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-sm font-bold text-zinc-900">{trade.stock}</td>
                  <td className="px-3 py-3.5 text-right font-mono text-sm text-zinc-700">
                    {Math.round(trade.price).toLocaleString()}원
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono text-sm text-zinc-700">
                    {trade.qty}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {trade.pnl !== undefined ? (
                      <span
                        className="font-mono text-sm font-bold"
                        style={{ color: trade.pnl >= 0 ? UP_COLOR : DOWN_COLOR }}
                      >
                        {trade.pnl >= 0 ? '+' : ''}
                        {trade.pnl.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-zinc-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 푸터: 매수/매도 건수 */}
        <div className="flex shrink-0 items-center gap-4 border-t border-zinc-100 bg-zinc-50 px-5 py-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: UP_COLOR }} />
            <span className="text-xs text-zinc-500">
              매수 {trades.filter((t) => t.type === 'BUY').length}건
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: DOWN_COLOR }} />
            <span className="text-xs text-zinc-500">
              매도 {trades.filter((t) => t.type === 'SELL').length}건
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
