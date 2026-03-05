import React from 'react';
import { Button } from '@/components/ui/Button';

export const HeroSection = () => {
    return (
        <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 pt-16">

            {/* Background elements */}
            <div className="absolute inset-0 z-0">
                <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#f8f6f0] to-white" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[50rem] h-[50rem] bg-[var(--color-oatmeal-green)]/5 rounded-full blur-3xl" />
            </div>

            {/* Content Container */}
            <div className="relative z-10 mx-auto max-w-4xl text-center flex flex-col items-center">

                {/* Badge */}
                <div className="mb-8 inline-flex items-center rounded-full border border-gray-200 bg-white/50 backdrop-blur px-4 py-1.5 text-sm font-medium text-gray-700 shadow-sm">
                    <span className="flex h-2 w-2 rounded-full bg-[var(--color-oatmeal-green)] mr-2" />
                    한국 주식 자동매매 플랫폼
                </div>

                {/* Headlines */}
                <h1 className="mb-4 text-5xl font-extrabold tracking-tight text-[#111111] sm:text-6xl md:text-7xl leading-tight">
                    <span className="block">전략 설정부터 실거래까지,</span>
                    <span className="block text-[var(--color-oatmeal-brown)] mt-2">돈 벌어서 밥 먹자</span>
                </h1>

                {/* Subtitle */}
                <p className="mx-auto mb-10 max-w-2xl text-lg text-gray-500 sm:text-xl leading-relaxed mt-6">
                    나만의 매매 전략을 설정하고, 백테스트로 검증한 뒤, 한국투자증권 API로 실거래까지 연동하세요. 오트밀이 24시간 시장을 감시합니다.
                </p>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
                    <Button variant="primary" size="lg" className="w-full sm:w-auto min-w-[200px] shadow-lg shadow-emerald-500/20 text-base md:text-lg">
                        무료로 시작하기 <span className="ml-2">→</span>
                    </Button>
                    <Button variant="outline" size="lg" className="w-full sm:w-auto min-w-[160px] text-base md:text-lg">
                        데모 체험하기
                    </Button>
                </div>
            </div>
        </section>
    );
};
