import React from 'react';
import { Button } from '@/components/ui/Button';
import Image from 'next/image';

export const Header = () => {
    return (
        <header className="fixed top-0 w-full z-50 bg-white border-b border-zinc-100">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
                {/* Logo Section */}
                <div className="flex items-center gap-2">
                    <Image src="/logo.jpg" alt="오트밀 로고" width={28} height={28} className="rounded" />
                    <span className="font-bold text-xl tracking-tight text-[var(--color-oatmeal-brown)]">
                        오트밀
                    </span>
                </div>

                {/* Action Section */}
                <div className="flex items-center gap-4">
                    <button className="text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors">
                        로그인
                    </button>
                    <Button variant="primary" size="sm">무료로 시작하기</Button>
                </div>
            </div>
        </header>
    );
};
