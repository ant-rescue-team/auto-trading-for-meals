'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getBrokerKeyStatus,
  getBrokerAccountBalance,
  disconnectBrokerKey,
} from '@/domains/broker/api/brokerApi';
import ConfirmModal from '../common/ConfirmModal';

type TradingMode = 'PAPER' | 'LIVE';

export default function BrokerageSettingsTab() {
  const [mode, setMode] = useState<TradingMode>('PAPER');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const queryClient = useQueryClient();

  const { data: status, isLoading: isStatusLoading } = useQuery({
    queryKey: ['broker', 'status', mode],
    queryFn: () => getBrokerKeyStatus(mode),
  });

  const { data: balance, isLoading: isBalanceLoading } = useQuery({
    queryKey: ['broker', 'balance', mode],
    queryFn: () => getBrokerAccountBalance(mode),
    enabled: !!status?.isConnected,
  });

  const disconnectMutation = useMutation({
    mutationFn: () => disconnectBrokerKey(mode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['broker', 'status', mode] });
      queryClient.invalidateQueries({ queryKey: ['broker', 'balance', mode] });
      setIsConfirmOpen(false);
      window.location.reload();
    },
  });

  const formatMoney = (value?: string | number) => {
    if (value === undefined || value === null || isNaN(Number(value))) return '-';
    return Number(value).toLocaleString() + '원';
  };

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      return date.toLocaleString('ko-KR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-zinc-900">증권사 연동</h3>
        <p className="mt-1 text-sm text-zinc-500">
          모의투자 및 실전투자용 한국투자증권 API 키 연동 상태를 확인합니다.
        </p>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex w-fit rounded-lg bg-zinc-100 p-1">
          <button
            onClick={() => setMode('PAPER')}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-all ${
              mode === 'PAPER'
                ? 'bg-white text-zinc-900 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-700'
            }`}
          >
            모의투자
          </button>
          <button
            onClick={() => setMode('LIVE')}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-all ${
              mode === 'LIVE'
                ? 'bg-white text-[#f59e0b] shadow-sm'
                : 'text-zinc-500 hover:text-zinc-700'
            }`}
          >
            실전투자
          </button>
        </div>
        {status?.isConnected && (
          <button
            onClick={() => setIsConfirmOpen(true)}
            className="rounded-lg px-3 py-1.5 text-sm font-bold text-[#ef4444] transition-colors hover:bg-red-50"
          >
            연동 해제
          </button>
        )}
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        {isStatusLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-20 rounded-xl bg-zinc-100" />
            <div className="h-8 rounded bg-zinc-100" />
            <div className="h-8 rounded bg-zinc-100" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#e8e4c9] font-bold text-[#6b6246]">
                  KIS
                </div>
                <div>
                  <h4 className="font-bold text-zinc-900">한국투자증권</h4>
                  <p className="text-xs text-zinc-400">Open API v1</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`h-2.5 w-2.5 rounded-full ${
                    status?.isConnected ? 'bg-[#4ade80]' : 'bg-zinc-300'
                  }`}
                />
                <span className="text-sm font-semibold text-zinc-600">
                  {status?.isConnected ? '연결됨' : '연결 안됨'}
                </span>
              </div>
            </div>

            <div className="space-y-4 px-2">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">API 토큰 상태</span>
                <span className="font-semibold text-zinc-800">
                  {status?.isConnected
                    ? status?.tokenStatus === 'ACTIVE'
                      ? '발급됨 (정상)'
                      : status?.tokenStatus
                    : '미발급'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">계좌 잔액 (예수금)</span>
                <span className="font-semibold text-zinc-800">
                  {status?.isConnected
                    ? isBalanceLoading
                      ? '조회 중...'
                      : formatMoney(balance?.balance)
                    : '-'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-zinc-500">마지막 연결</span>
                <span className="font-semibold text-zinc-800">
                  {status?.isConnected ? formatDate(status?.lastConnected) : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">거래 모드</span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold text-white shadow-sm ${
                    mode === 'PAPER' ? 'bg-[#7d6b5d]' : 'bg-[#f59e0b]'
                  }`}
                >
                  {mode === 'PAPER' ? '모의투자' : '실전투자'}
                </span>
              </div>
            </div>

            {!status?.isConnected && (
              <div className="mt-4 flex justify-center border-t border-zinc-100 pt-4">
                <p className="text-xs text-zinc-400">
                  새로운 API 키 연동은 자동매매 대시보드 페이지에서 가능합니다.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={isConfirmOpen}
        title="API 연동 해제"
        message={`정말로 한국투자증권 (${mode === 'PAPER' ? '모의' : '실전'}) 연동을 해제하시겠습니까?\n해제 시 진행 중인 자동매매가 중단될 수 있습니다.`}
        confirmText="해제하기"
        onConfirm={() => disconnectMutation.mutate()}
        onCancel={() => setIsConfirmOpen(false)}
        isNested={true}
      />
    </div>
  );
}
