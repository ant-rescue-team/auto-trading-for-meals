'use client';

import React from 'react';
import { LayoutList, ExternalLink } from 'lucide-react';
import { KIS_API_PORTAL_URL } from '../constants/brokerConstants';

const GUIDE_STEPS = [
  '한국투자증권 계좌 개설',
  'Open API 서비스 신청 (홈페이지)',
  'App Key / App Secret 발급 완료',
  '전략 수립 및 백테스트 검증',
  '계좌 연동 및 거래 시작',
];

const IntegrationGuide = () => {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      {/* Header */}
      <div className="mb-5 flex items-center gap-2">
        <LayoutList size={18} className="text-zinc-700" />
        <h3 className="text-base font-bold text-zinc-900">연동 가이드</h3>
      </div>

      {/* Steps */}
      <ol className="space-y-4">
        {GUIDE_STEPS.map((step, index) => (
          <li key={index} className="flex items-start gap-3">
            <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-500">
              {index + 1}
            </span>
            <span className="pt-0.5 text-sm leading-snug text-zinc-700">{step}</span>
          </li>
        ))}
      </ol>

      {/* External Link */}
      <a
        href={KIS_API_PORTAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-oatmeal-brown)] transition-colors hover:underline"
      >
        <ExternalLink size={14} />
        한국투자증권 Open API 포털 바로가기
      </a>
    </div>
  );
};

export default IntegrationGuide;
