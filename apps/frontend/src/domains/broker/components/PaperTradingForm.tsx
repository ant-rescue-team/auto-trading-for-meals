'use client';

import React, { useState } from 'react';
import { useBrokerStore } from '../store/brokerStore';
import {
  Eye,
  EyeOff,
  Wifi,
  WifiOff,
  Lock,
  CheckCircle2,
  AlertCircle,
  BookOpen,
} from 'lucide-react';

interface PaperTradingFormProps {
  onOpenGuide?: () => void;
}

const PaperTradingForm = ({ onOpenGuide }: PaperTradingFormProps = {}) => {
  const {
    appKey,
    appSecret,
    accountNumber,
    paperConnection,
    setAppKey,
    setAppSecret,
    setAccountNumber,
    connect,
    disconnect,
  } = useBrokerStore();

  const [showSecret, setShowSecret] = useState(false);

  const { connectionStatus, errorMessage } = paperConnection;
  const isConnecting = connectionStatus === 'connecting';
  const isConnected = connectionStatus === 'connected';
  const isError = connectionStatus === 'error';
  const isFormValid =
    appKey.trim() !== '' && appSecret.trim() !== '' && accountNumber.trim() !== '';

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormValid && !isConnecting && !isConnected) {
      connect();
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between gap-3">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--color-oatmeal-green)] text-lg">
            🔑
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900">모의투자 API 연동</h2>
            <p className="mt-0.5 text-sm text-zinc-500">
              한국투자증권 Open API 키를 입력하여 모의 매매를 시작하세요
            </p>
          </div>
        </div>
        {onOpenGuide && (
          <button
            type="button"
            onClick={onOpenGuide}
            className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-bold text-zinc-700 shadow-sm transition hover:bg-zinc-100 hover:text-zinc-900"
          >
            <BookOpen size={16} className="text-[var(--color-oatmeal-brown)]" />
            연동 가이드
          </button>
        )}
      </div>

      {/* Connected Success Banner */}
      {isConnected && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 px-4 py-3">
          <CheckCircle2 size={20} className="flex-shrink-0 text-emerald-600" />
          <div>
            <p className="text-sm font-semibold text-emerald-800">API 연동 완료</p>
            <p className="text-xs text-emerald-600">
              한국투자증권 모의투자 API가 정상적으로 연동되었습니다.
            </p>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {isError && errorMessage && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 px-4 py-3">
          <AlertCircle size={20} className="flex-shrink-0 text-red-500" />
          <div>
            <p className="text-sm font-semibold text-red-800">연결 실패</p>
            <p className="text-xs text-red-600">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleConnect} className="space-y-6">
        {/* App Key */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-700">App Key</label>
          <input
            type="text"
            value={appKey}
            onChange={(e) => setAppKey(e.target.value.replace(/\s/g, ''))}
            disabled={isConnected}
            placeholder="PSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-2 focus:ring-[var(--color-oatmeal-green)] focus:outline-none disabled:cursor-not-allowed disabled:bg-zinc-100"
          />
        </div>

        {/* App Secret */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-700">App Secret</label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              value={appSecret}
              onChange={(e) => setAppSecret(e.target.value.replace(/\s/g, ''))}
              disabled={isConnected}
              placeholder="••••••••••••••••••••••••"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 pr-12 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-2 focus:ring-[var(--color-oatmeal-green)] focus:outline-none disabled:cursor-not-allowed disabled:bg-zinc-100"
            />
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-zinc-400 transition-colors hover:text-zinc-600"
              aria-label={showSecret ? '비밀번호 숨기기' : '비밀번호 보기'}
            >
              {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {/* Account Number */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-700">
            계좌번호
            <span className="ml-2 text-xs font-normal text-zinc-400">(8자리)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 8);
                setAccountNumber(v);
              }}
              disabled={isConnected}
              placeholder="xxxxxxxx"
              maxLength={8}
              className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-2 focus:ring-[var(--color-oatmeal-green)] focus:outline-none disabled:cursor-not-allowed disabled:bg-zinc-100"
            />
            <span className="text-sm font-semibold text-zinc-500">-01</span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">계좌상품코드(-01)는 자동으로 추가됩니다</p>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-3 pt-2">
          {isConnected ? (
            <button
              type="button"
              onClick={() => disconnect()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-50 px-6 py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-100"
            >
              <WifiOff size={16} />
              연동 해제
            </button>
          ) : (
            <button
              type="submit"
              disabled={!isFormValid || isConnecting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--color-oatmeal-brown)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isConnecting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  연결 중...
                </>
              ) : (
                <>
                  <Wifi size={16} />
                  연결하기
                </>
              )}
            </button>
          )}
        </div>
      </form>

      {/* Security Notice */}
      <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-green-100 bg-green-50/50 px-4 py-3">
        <Lock size={16} className="mt-0.5 flex-shrink-0 text-green-700" />
        <p className="text-sm leading-relaxed text-green-800">
          입력하신 키는{' '}
          <span className="font-semibold underline decoration-green-400 underline-offset-2">
            AES-256 암호화
          </span>
          로 안전하게 보호되며, 오직 본인의 거래 실행에만 사용됩니다.
        </p>
      </div>
    </div>
  );
};

export default PaperTradingForm;
