import React from 'react';
import Image from 'next/image';

export const Footer = () => {
    return (
        <footer className="w-full bg-zinc-50 border-t border-zinc-100 py-12">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between px-6 md:flex-row">

                {/* Left: Logo snippet */}
                <div className="flex items-center gap-2 mb-4 md:mb-0">
                    <Image src="/logo.jpg" alt="오트밀 로고" width={24} height={24} className="rounded" />
                    <span className="text-base font-extrabold text-[var(--color-oatmeal-brown)] tracking-tight ml-0.5">오트밀</span>
                </div>

                {/* Right: Disclaimer Text */}
                <div className="text-xs text-zinc-500 text-center md:text-right">
                    <p>본 서비스는 투자 참고용이며, 투자에 대한 최종 판단과 책임은 이용자 본인에게 있습니다.</p>
                    <p>오트밀은 투자 중 발생한 어떠한 책임을 지지 않습니다.</p>
                </div>

            </div>
        </footer>
    );
};
