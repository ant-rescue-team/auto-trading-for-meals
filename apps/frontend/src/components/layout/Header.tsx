'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import Image from 'next/image';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { clearAccessToken, getAccessToken } from '@/lib/authToken';
import { getMyProfile } from '@/domains/user/api/userApi';
import { useRouter } from 'next/navigation';
import { EasterEggOverlay } from '@/components/common/EasterEgg/EasterEggOverlay';
import { MiniGameModal } from '@/components/common/EasterEgg/MiniGameModal';

export const Header = () => {
  const { isLoggedIn, user, setUser, logout: storeLogout } = useAuthStore();
  const router = useRouter();

  // Easter Egg States
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  const [showMiniGame, setShowMiniGame] = useState(false);
  const clickCountRef = useRef(0);
  const lastClickTimeRef = useRef(0);

  const handleLogoClick = (e: React.MouseEvent) => {
    if (!isLoggedIn) return; // 로그인 안 했을 때는 기본 이동 동작 허용
    e.preventDefault(); // 로그인 했을 때는 대시보드 강제 이동 방지

    const now = Date.now();
    // 4초 안에 12번 이상 클릭 체크
    if (now - lastClickTimeRef.current > 4000) {
      clickCountRef.current = 1;
      lastClickTimeRef.current = now;
    } else {
      clickCountRef.current += 1;
      if (clickCountRef.current >= 12) {
        setShowEasterEgg(true);
        clickCountRef.current = 0; // 발동 후 카운트 초기화
      }
    }
  };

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

  return (
    <>
      <header className="fixed top-0 z-50 w-full border-b border-zinc-100 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          {/* Logo Section */}
          <div
            onClick={(e) => {
              if (isLoggedIn) {
                handleLogoClick(e);
              } else {
                router.push('/');
              }
            }}
            className="flex cursor-pointer items-center gap-2"
          >
            <Image src="/logo.jpg" alt="오트밀 로고" width={28} height={28} className="rounded" />
            <span className="text-xl font-bold tracking-tight text-[var(--color-oatmeal-brown)]">
              오트밀
            </span>
          </div>

          {/* Action Section */}
          <div className="flex items-center gap-4">
            {isLoggedIn && user ? (
              <div className="flex items-center justify-center rounded-full bg-zinc-100 px-4 py-2 text-sm font-bold whitespace-nowrap text-[var(--color-oatmeal-brown)]">
                {user.nickname || '사용자'} 님
              </div>
            ) : (
              <>
                <Button variant="primary" size="sm" onClick={() => router.push('/login')}>
                  로그인
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Easter Egg Overlay Component */}
      {showEasterEgg && (
        <EasterEggOverlay
          onClose={() => setShowEasterEgg(false)}
          onStartGame={() => {
            setShowEasterEgg(false);
            setShowMiniGame(true);
          }}
        />
      )}

      {/* Easter Egg Mini Game Modal */}
      {showMiniGame && <MiniGameModal onClose={() => setShowMiniGame(false)} />}
    </>
  );
};
