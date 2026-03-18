'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { checkNickname, getMyProfile } from '@/domains/user/api/userApi';
import Image from 'next/image';
import apiClient from '@/lib/apiClient';
import { setAccessToken } from '@/lib/authToken';
import { useAuthStore } from '@/domains/auth/store/authStore';

const DEFAULT_SYMBOL_ID = 782;

function SignupForm() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const searchParams = useSearchParams();
  const tempId = searchParams.get('tempId');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();

    if (!tempId) {
      setError('유효하지 않은 접근입니다. 다시 로그인해주세요.');
      return;
    }

    if (!trimmed) {
      setError('닉네임을 입력해주세요.');
      return;
    }
    if (trimmed.length < 2 || trimmed.length > 10) {
      setError('닉네임은 2~10자 사이여야 합니다.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const isDuplicate = await checkNickname(trimmed);
      if (isDuplicate) {
        setError('이미 사용 중인 닉네임입니다.');
        return;
      }

      const response = await apiClient.post('/api/auth/signup', {
        tempId,
        nickname: trimmed,
      });

      const { data } = response.data;
      if (data && data.accessToken) {
        setAccessToken(data.accessToken);

        // 프로필 정보 즉시 갱신 (헤더 반영용)
        const profile = await getMyProfile();
        setUser(profile);
      }

      router.replace(`/market-data?symbol_id=${DEFAULT_SYMBOL_ID}`);
    } catch {
      setError('닉네임 설정 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf9f8]">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl bg-white px-10 py-12 shadow-md">
        {/* 로고 */}
        <div className="flex flex-col items-center gap-2">
          <Image src="/logo.jpg" alt="오트밀 로고" width={48} height={48} className="rounded-xl" />
          <h1 className="text-2xl font-bold tracking-tight text-[#5C4033]">오트밀</h1>
          <p className="text-sm text-zinc-500">사용할 닉네임을 입력해주세요</p>
        </div>

        <hr className="w-full border-zinc-100" />

        {/* 닉네임 입력 폼 */}
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="닉네임 (2~10자)"
            maxLength={10}
            className="w-full rounded-xl border border-zinc-200 px-4 py-3 text-sm transition-colors outline-none focus:border-[#5C4033]"
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#5C4033] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#4a3329] disabled:opacity-50"
          >
            {loading ? '저장 중...' : '시작하기'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-10">로딩 중...</div>}>
      <SignupForm />
    </Suspense>
  );
}
