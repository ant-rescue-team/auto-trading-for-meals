'use client';

import { setAccessToken } from '@/lib/authToken';
import { getMyProfile } from '@/domains/user/api/userApi';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

const DEFAULT_SYMBOL_ID = 782;

export default function OAuthCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuthStore();

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    if (!accessToken) {
      router.replace('/');
      return;
    }

    setAccessToken(accessToken);

    // 닉네임 여부로 신규 유저 판단
    getMyProfile()
      .then((profile) => {
        setUser(profile); // 스토어 업데이트
        if (!profile.nickname) {
          router.replace('/signup');
        } else {
          const targetSymbolId =
            typeof profile.lastViewedSymbolId === 'number' && profile.lastViewedSymbolId > 0
              ? profile.lastViewedSymbolId
              : DEFAULT_SYMBOL_ID;
          router.replace(`/market-data?symbol_id=${targetSymbolId}`);
        }
      })
      .catch(() => {
        router.replace('/');
      });
  }, [router, searchParams, setUser]);

  return <div className="p-6 text-sm text-gray-500">로그인 처리 중입니다...</div>;
}
