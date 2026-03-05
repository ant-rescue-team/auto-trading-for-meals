'use client';
import React from 'react';
import { User, MoveUpRight, Link } from 'lucide-react';
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver';

export const FeatureStepsSection = () => {
    const { ref: sectionRef, isVisible } = useIntersectionObserver();

    const steps = [
        {
            num: "01",
            icon: <User className="w-7 h-7 text-[var(--color-oatmeal-brown)]" />,
            title: "전략 설정",
            desc: "이동평균선, RSI 등 검증된 기술적 지표를 조합하여 나만의 매매 전략을 손쉽게 설정합니다."
        },
        {
            num: "02",
            icon: <MoveUpRight className="w-7 h-7 text-[var(--color-oatmeal-brown)]" />,
            title: "백테스트 검증",
            desc: "과거 데이터로 전략의 수익률, 승률, MDD를 시뮬레이션하여 실전 투입 전 검증합니다."
        },
        {
            num: "03",
            icon: <Link className="w-7 h-7 text-[var(--color-oatmeal-brown)]" />,
            title: "실거래 연동",
            desc: "한국투자증권 API를 연동하여 검증된 전략으로 실제 주식 매매를 자동 실행합니다."
        }
    ];

    return (
        <section ref={sectionRef} className="w-full bg-white py-24 pb-12">
            <div className="mx-auto max-w-6xl px-6">

                <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative z-10">
                    {steps.map((step, idx) => (
                        <div
                            key={idx}
                            className={`flex flex-col items-center text-center relative group transition-all duration-700 ease-out
                                ${isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'}`}
                            style={{ transitionDelay: `${idx * 150}ms` }}
                        >
                            <div className="flex items-center justify-center gap-3 mb-6">
                                <div className="h-14 w-14 rounded-2xl bg-[#f8f6f0] flex items-center justify-center relative shadow-sm transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-md">
                                    <span className="absolute -top-2 -left-2 text-xs font-bold text-[var(--color-oatmeal-brown)] bg-white px-1.5 py-0.5 rounded shadow-sm border border-[#ece6cc]">
                                        {step.num}
                                    </span>
                                    {step.icon}
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-3 transition-colors duration-300 group-hover:text-[var(--color-oatmeal-brown)]">{step.title}</h3>
                            <p className="text-gray-500 leading-relaxed text-sm max-w-xs px-2">
                                {step.desc}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};
