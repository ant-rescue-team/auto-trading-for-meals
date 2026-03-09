'use client';

import React, { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import Image from 'next/image';
import Link from 'next/link';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { logout as apiLogout } from '@/domains/auth/api/authApi';
import { clearAccessToken, getAccessToken } from '@/lib/authToken';
import { getMyProfile } from '@/domains/user/api/userApi';
import { useRouter } from 'next/navigation';

export const Header = () => {
  const { isLoggedIn, user, setUser, logout: storeLogout } = useAuthStore();
  const router = useRouter();

  // 새로고침 시 토큰이 있으면 유저 정보 자동 복구
  useEffect(() => {
    const token = getAccessToken();
    if (token && !user) {
      getMyProfile()
        .then((profile) => setUser(profile))
        .catch(() => {
          clearAccessToken();
          storeLogout();
        });
    }
  }, [user, setUser, storeLogout]);

  const handleLogout = async () => {
    try {
      await apiLogout();
    } finally {
      clearAccessToken();
      storeLogout();
      router.push('/');
    }
  };

  return (
    <header className="fixed top-0 z-50 w-full border-b border-zinc-100 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        {/* Logo Section */}
        <Link href="/" className="flex items-center gap-2">
          <Image src="/logo.jpg" alt="오트밀 로고" width={28} height={28} className="rounded" />
          <span className="text-xl font-bold tracking-tight text-[var(--color-oatmeal-brown)]">
            오트밀
          </span>
        </Link>

        {/* Action Section */}
        <div className="flex items-center gap-4">
          {isLoggedIn && user ? (
            <>
              <span className="text-sm font-semibold text-zinc-700">
                {user.nickname || '신약'}님
              </span>
              <button
                onClick={handleLogout}
                className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
              >
                로그아웃
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
              >
                로그인
              </Link>
              <Button variant="primary" size="sm" onClick={() => router.push('/login')}>
                무료로 시작하기
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
