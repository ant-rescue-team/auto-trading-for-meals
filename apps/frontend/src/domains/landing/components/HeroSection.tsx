'use client';

import React, { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/domains/auth/store/authStore';

export const HeroSection = () => {
  const router = useRouter();
  const { isLoggedIn, user } = useAuthStore();
  const hasNickname = !!user?.nickname?.trim();

  useEffect(() => {
    if (isLoggedIn && hasNickname) {
      router.replace('/dashboard');
    }
  }, [isLoggedIn, hasNickname, router]);

  const handleStartClick = () => {
    if (isLoggedIn && hasNickname) {
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  };
  return (
    <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 pt-16">
      {/* Background elements */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#f8f6f0] to-white" />
        <div className="absolute top-1/2 left-1/2 h-[50rem] w-[50rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-oatmeal-green)]/5 blur-3xl" />
      </div>

      {/* Content Container */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center">
        {/* Badge */}
        <div className="mb-8 inline-flex items-center rounded-full border border-gray-200 bg-white/50 px-4 py-1.5 text-sm font-medium text-gray-700 shadow-sm backdrop-blur">
          <span className="mr-2 flex h-2 w-2 rounded-full bg-[var(--color-oatmeal-green)]" />
          한국 주식 자동매매 플랫폼
        </div>

        {/* Headlines */}
        <h1 className="mb-4 text-5xl leading-tight font-extrabold tracking-tight text-[#111111] sm:text-6xl md:text-7xl">
          <span className="block">전략 설정부터 실거래까지,</span>
          <span className="mt-2 block text-[var(--color-oatmeal-brown)]">돈 벌어서 밥 먹자</span>
        </h1>

        {/* Subtitle */}
        <p className="mx-auto mt-6 mb-10 max-w-2xl text-lg leading-relaxed text-gray-500 sm:text-xl">
          나만의 매매 전략을 설정하고, 백테스트로 검증한 뒤, 한국투자증권 API로 실거래까지
          연동하세요. 오트밀이 24시간 시장을 감시합니다.
        </p>

        {/* CTAs */}
        <div className="flex w-full flex-col items-center justify-center gap-4 sm:w-auto sm:flex-row">
          <Button
            variant="primary"
            size="lg"
            onClick={handleStartClick}
            className="w-full min-w-[200px] text-base shadow-lg shadow-emerald-500/20 sm:w-auto md:text-lg"
          >
            무료로 시작하기 <span className="ml-2">→</span>
          </Button>
        </div>
      </div>
    </section>
  );
};
