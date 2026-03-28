'use client';

import React, { useState } from 'react';
import { useBrokerStore } from '../store/brokerStore';
import {
  Eye,
  EyeOff,
  Wifi,
  WifiOff,
  ShieldCheck,
  Check,
  Lock,
  AlertCircle,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';

interface LiveTradingFormProps {
  onOpenGuide?: () => void;
}

const LiveTradingForm = ({ onOpenGuide }: LiveTradingFormProps = {}) => {
  const {
    liveAppKey,
    liveAppSecret,
    liveAccountNumber,
    hasAgreedToTerms,
    liveConnection,
    setLiveAppKey,
    setLiveAppSecret,
    setLiveAccountNumber,
    setHasAgreedToTerms,
    connect,
    disconnect,
  } = useBrokerStore();

  const [showSecret, setShowSecret] = useState(false);

  const { connectionStatus, errorMessage } = liveConnection;
  const isConnecting = connectionStatus === 'connecting';
  const isConnected = connectionStatus === 'connected';
  const isError = connectionStatus === 'error';
  const isFormValid =
    liveAppKey.trim() !== '' &&
    liveAppSecret.trim() !== '' &&
    liveAccountNumber.trim() !== '' &&
    hasAgreedToTerms;

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormValid && !isConnecting && !isConnected) {
      connect();
    }
  };

  return (
    <div className="space-y-5">
      {/* API Key Form */}
      <div className="rounded-2xl border-2 border-amber-200 bg-white p-8 shadow-sm ring-1 ring-amber-100">
        {/* Header */}
        <div className="mb-8 flex items-start justify-between gap-3">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-lg shadow-sm">
              <ShieldCheck size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">실전투자 API 연동</h2>
              <p className="mt-0.5 text-sm text-zinc-500">
                한국투자증권 실전 Open API 키를 입력하여 실제 매매를 시작하세요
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
                한국투자증권 실전투자 API가 정상적으로 연동되었습니다.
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

        {/* Terms Agreement */}
        <label className="mb-6 flex cursor-pointer items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 transition-colors hover:bg-amber-50">
          <div className="relative flex-shrink-0">
            <input
              type="checkbox"
              checked={hasAgreedToTerms}
              onChange={(e) => setHasAgreedToTerms(e.target.checked)}
              className="peer sr-only"
              disabled={isConnected}
            />
            <div className="flex h-5 w-5 items-center justify-center rounded border-2 border-amber-300 bg-white transition-colors peer-checked:border-amber-500 peer-checked:bg-amber-500">
              {hasAgreedToTerms ? <Check size={14} className="text-white" /> : null}
            </div>
          </div>
          <span className="text-sm leading-relaxed text-amber-900">
            <span className="font-semibold">실전 매매 이용약관에 동의합니다.</span> <br />
            실거래를 통해 발생하는 손익에 대한 책임은 사용자 본인에게 있음을 확인합니다.
          </span>
        </label>

        {/* Form */}
        <form
          onSubmit={handleConnect}
          className={`space-y-6 transition-opacity duration-300 ${hasAgreedToTerms ? 'opacity-100' : 'pointer-events-none opacity-40'}`}
        >
          {/* App Key */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-zinc-700">App Key</label>
            <input
              type="text"
              value={liveAppKey}
              onChange={(e) => setLiveAppKey(e.target.value.replace(/\s/g, ''))}
              disabled={!hasAgreedToTerms || isConnected}
              placeholder="PSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              className="w-full rounded-xl border border-amber-200 bg-amber-50/30 px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-200 focus:outline-none disabled:cursor-not-allowed disabled:bg-zinc-100"
            />
          </div>

          {/* App Secret */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-zinc-700">App Secret</label>
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                value={liveAppSecret}
                onChange={(e) => setLiveAppSecret(e.target.value.replace(/\s/g, ''))}
                disabled={!hasAgreedToTerms || isConnected}
                placeholder="••••••••••••••••••••••••"
                className="w-full rounded-xl border border-amber-200 bg-amber-50/30 px-4 py-3 pr-12 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-200 focus:outline-none disabled:cursor-not-allowed disabled:bg-zinc-100"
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
                value={liveAccountNumber}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 8);
                  setLiveAccountNumber(v);
                }}
                disabled={!hasAgreedToTerms || isConnected}
                placeholder="50173770"
                maxLength={8}
                className="flex-1 rounded-xl border border-amber-200 bg-amber-50/30 px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-200 focus:outline-none disabled:cursor-not-allowed disabled:bg-zinc-100"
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
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:from-amber-600 hover:to-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isConnecting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    연결 중...
                  </>
                ) : (
                  <>
                    <Wifi size={16} />
                    실전 연결하기
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* Security Notice */}
        <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3">
          <Lock size={16} className="mt-0.5 flex-shrink-0 text-amber-600" />
          <p className="text-sm leading-relaxed text-amber-900">
            입력하신 키는{' '}
            <span className="font-bold underline decoration-amber-400 underline-offset-2">
              AES-256 암호화
            </span>
            로 안전하게 보호되며, 오직 본인의 거래 실행에만 사용됩니다.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LiveTradingForm;
