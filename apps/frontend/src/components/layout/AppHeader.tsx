'use client';

import SearchBar from '@/components/layout/SearchBar';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { logout as apiLogout } from '@/domains/auth/api/authApi';
import { getMyProfile } from '@/domains/user/api/userApi';
import { clearAccessToken, getAccessToken } from '@/lib/authToken';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function AppHeader() {
  const { user, setUser, logout: storeLogout } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      return;
    }

    getMyProfile()
      .then((profile) => {
        setUser(profile);
      })
      .catch(() => {
        clearAccessToken();
        storeLogout();
        router.replace('/login');
      });
  }, [router, setUser, storeLogout]);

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
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-100 bg-white px-4">
      <div className="w-full max-w-xl flex-1">
        <SearchBar />
      </div>

      {user && (
        <div className="ml-4 flex flex-shrink-0 items-center gap-3">
          {/* 유동적 길이의 프로필 버튼 */}
          <div className="flex items-center justify-center rounded-full bg-zinc-100 px-4 py-1.5 text-sm font-bold whitespace-nowrap text-[var(--color-oatmeal-brown)]">
            {user?.nickname || '사용자'} 님
          </div>

          {/* 로그아웃 버튼 */}
          <button
            onClick={handleLogout}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            title="로그아웃"
          >
            로그아웃
          </button>
        </div>
      )}
    </header>
  );
}
