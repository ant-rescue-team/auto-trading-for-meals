'use client';
import React from 'react';
import { Activity, ShieldCheck, Zap } from 'lucide-react';
import { useIntersectionObserver } from '@/hooks/useIntersectionObserver';

export const BottomFeaturesSection = () => {
    const { ref: sectionRef, isVisible } = useIntersectionObserver();

    const features = [
        {
            num: "04",
            icon: <Activity className="w-7 h-7" />,
            title: "실시간 모니터링",
            desc: "대시보드에서 보유 종목, 수익률, 실행 로그를 실시간으로 확인하세요."
        },
        {
            num: "05",
            icon: <ShieldCheck className="w-7 h-7" />,
            title: "안전한 페이퍼 트레이딩",
            desc: "실제 계좌 투입 전, 가상 자금으로 전략을 충분히 테스트할 수 있습니다."
        },
        {
            num: "06",
            icon: <Zap className="w-7 h-7" />,
            title: "빠른 체결 속도",
            desc: "한국투자증권 OpenAPI를 통해 밀리초 단위의 빠른 주문 체결을 제공합니다."
        }
    ];

    return (
        <section ref={sectionRef} className="w-full bg-white py-24 pb-32">
            <div className="mx-auto max-w-6xl px-6">

                <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                    {features.map((feature, idx) => (
                        <div
                            key={idx}
                            className={`flex flex-col items-center text-center relative group transition-all duration-700 ease-out
                                ${isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95'}`}
                            style={{ transitionDelay: `${idx * 150}ms` }}
                        >
                            <div className="flex items-center justify-center gap-3 mb-6">
                                <div className="h-14 w-14 rounded-2xl bg-[#f8f6f0] flex items-center justify-center relative shadow-sm transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-md text-[var(--color-oatmeal-brown)]">
                                    <span className="absolute -top-2 -left-2 text-xs font-bold text-[var(--color-oatmeal-brown)] bg-white px-1.5 py-0.5 rounded shadow-sm border border-[#ece6cc]">
                                        {feature.num}
                                    </span>
                                    {feature.icon}
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-3 transition-colors duration-300 group-hover:text-[var(--color-oatmeal-brown)]">{feature.title}</h3>
                            <p className="text-gray-500 leading-relaxed text-sm max-w-xs px-2">
                                {feature.desc}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};
