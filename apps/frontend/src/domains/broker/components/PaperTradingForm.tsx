'use client';

import React, { useState } from 'react';
import { useBrokerStore } from '../store/brokerStore';
import { Eye, EyeOff, Wifi, ExternalLink, Lock } from 'lucide-react';
import { KIS_API_PORTAL_URL } from '../constants/brokerConstants';

const PaperTradingForm = () => {
  const {
    appKey,
    appSecret,
    accountNumber,
    connectionStatus,
    setAppKey,
    setAppSecret,
    setAccountNumber,
    connect,
  } = useBrokerStore();

  const [showSecret, setShowSecret] = useState(false);

  const isConnecting = connectionStatus === 'connecting';
  const isFormValid =
    appKey.trim() !== '' && appSecret.trim() !== '' && accountNumber.trim() !== '';

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormValid && !isConnecting) {
      connect();
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
      {/* Header */}
      <div className="mb-8 flex items-start gap-3">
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

      {/* Form */}
      <form onSubmit={handleConnect} className="space-y-6">
        {/* App Key */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-700">App Key</label>
          <input
            type="text"
            value={appKey}
            onChange={(e) => setAppKey(e.target.value)}
            placeholder="PSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-2 focus:ring-[var(--color-oatmeal-green)] focus:outline-none"
          />
        </div>

        {/* App Secret */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-zinc-700">App Secret</label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              value={appSecret}
              onChange={(e) => setAppSecret(e.target.value)}
              placeholder="••••••••••••••••••••••••"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 pr-12 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-2 focus:ring-[var(--color-oatmeal-green)] focus:outline-none"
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
            <span className="ml-2 text-xs font-normal text-zinc-400">(8자리-2자리)</span>
          </label>
          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="12345678-01"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-[var(--color-oatmeal-brown)] focus:bg-white focus:ring-2 focus:ring-[var(--color-oatmeal-green)] focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-zinc-400">예: 50123456-01 (증권사 지점번호 포함)</p>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-3 pt-2">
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

          <a
            href={KIS_API_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            <ExternalLink size={16} />
            API 발급 안내
          </a>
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
