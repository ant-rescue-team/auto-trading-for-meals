'use client';

import React from 'react';
import { useBrokerStore } from '../store/brokerStore';
import { Landmark } from 'lucide-react';

const ConnectionStatus = () => {
  const { investmentMode, paperConnection, liveConnection } = useBrokerStore();

  const connection = investmentMode === 'live' ? liveConnection : paperConnection;
  const { connectionStatus, lastConnected, tokenStatus, balance } = connection;

  const statusConfig = {
    disconnected: { label: '연결 안됨', dotColor: 'bg-zinc-400', textColor: 'text-zinc-500' },
    connecting: {
      label: '연결 중...',
      dotColor: 'bg-amber-400 animate-pulse',
      textColor: 'text-amber-600',
    },
    connected: { label: '연결됨', dotColor: 'bg-emerald-500', textColor: 'text-emerald-600' },
    error: { label: '오류', dotColor: 'bg-red-500', textColor: 'text-red-600' },
  };

  const status = statusConfig[connectionStatus];

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      {/* Header */}
      <div className="mb-5 flex items-center gap-2">
        <Landmark size={18} className="text-zinc-700" />
        <h3 className="text-base font-bold text-zinc-900">연결 상태</h3>
      </div>

      {/* Broker Card */}
      <div className="mb-5 flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-oatmeal-green)] text-xs font-bold text-[var(--color-oatmeal-brown)]">
            KIS
          </span>
          <div>
            <p className="text-sm font-semibold text-zinc-900">한국투자증권</p>
            <p className="text-xs text-zinc-400">Open API v1</p>
          </div>
        </div>
        <div className={`flex items-center gap-1.5 text-xs font-medium ${status.textColor}`}>
          <span className={`h-2 w-2 rounded-full ${status.dotColor}`} />
          {status.label}
        </div>
      </div>

      {/* Status Details */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">API 토큰 상태</span>
          <span className="font-medium text-zinc-900">{tokenStatus}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">계좌 잔액</span>
          <span className="font-medium text-zinc-900">
            {balance && balance !== '-' ? `${Number(balance).toLocaleString()} 원` : '-'}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">마지막 연결</span>
          <span className="font-medium text-zinc-900">{lastConnected ?? '-'}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500">거래 모드</span>
          {investmentMode === 'paper' ? (
            <span className="rounded-full bg-[var(--color-oatmeal-green)] px-3 py-0.5 text-xs font-semibold text-[var(--color-oatmeal-brown)]">
              모의투자
            </span>
          ) : (
            <span className="rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-3 py-0.5 text-xs font-semibold text-white shadow-sm">
              실전투자
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConnectionStatus;
