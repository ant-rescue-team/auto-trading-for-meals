'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMyProfile, updateNickname, checkNickname } from '@/domains/user/api/userApi';
import Image from 'next/image';

export default function ProfileSettingsTab() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: getMyProfile,
  });

  const [nickname, setNickname] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [isAvailable, setIsAvailable] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (profile?.nickname) {
      setNickname(profile.nickname);
    }
  }, [profile]);

  useEffect(() => {
    const trimmed = nickname.trim();
    if (!trimmed) {
      setStatusMsg('');
      setIsAvailable(false);
      return;
    }

    if (trimmed === profile?.nickname) {
      setStatusMsg('');
      setIsAvailable(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsChecking(true);
      try {
        const isDuplicated = await checkNickname(trimmed);
        if (isDuplicated) {
          setStatusMsg('이미 사용 중인 닉네임입니다.');
          setIsAvailable(false);
        } else {
          setStatusMsg('사용 가능한 닉네임입니다.');
          setIsAvailable(true);
        }
      } catch (error) {
        setStatusMsg('중복 확인 중 오류가 발생했습니다.');
        setIsAvailable(false);
      } finally {
        setIsChecking(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [nickname, profile?.nickname]);

  const updateMutation = useMutation({
    mutationFn: updateNickname,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setStatusMsg('닉네임이 성공적으로 변경되었습니다.');
      setIsAvailable(false); // 변경 완료 시 재저장 방지를 위해 비활성화
    },
    onError: () => {
      setStatusMsg('닉네임 변경에 실패했습니다. 다시 시도해 주세요.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAvailable && !updateMutation.isPending && !isChecking) {
      updateMutation.mutate(nickname.trim());
    }
  };

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-6">
        <div>
          <div className="h-6 w-32 rounded bg-zinc-200" />
          <div className="mt-2 h-4 w-64 rounded bg-zinc-100" />
        </div>
        <div className="h-32 rounded-xl bg-zinc-100" />
      </div>
    );
  }

  const getStatusColor = () => {
    if (statusMsg === '사용 가능한 닉네임입니다.') return 'text-[#4ade80]';
    if (statusMsg === '닉네임이 성공적으로 변경되었습니다.')
      return 'text-[var(--color-oatmeal-brown)]';
    return 'text-red-500';
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-zinc-900">프로필 설정</h3>
        <p className="mt-1 text-sm text-zinc-500">오트밀에서 사용할 닉네임을 설정할 수 있습니다.</p>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="nickname" className="mb-2 block text-sm font-semibold text-zinc-700">
              닉네임
            </label>
            <div className="flex gap-2">
              <input
                id="nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="새 닉네임 입력"
                className="flex-1 rounded-lg border border-zinc-300 px-4 py-2 text-sm transition-all outline-none placeholder:text-zinc-400 focus:border-[#7d6b5d] focus:ring-1 focus:ring-[#7d6b5d]"
                maxLength={20}
              />
              <button
                type="submit"
                disabled={!isAvailable || updateMutation.isPending || isChecking}
                className="hover:bg-opacity-90 flex w-[84px] items-center justify-center rounded-lg bg-[#7d6b5d] py-2 text-sm font-bold text-white transition-colors disabled:opacity-50"
              >
                {updateMutation.isPending || isChecking ? (
                  <svg
                    className="h-5 w-5 animate-spin text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                ) : (
                  '저장'
                )}
              </button>
            </div>
            {(statusMsg || isChecking) && (
              <p className={`mt-2 text-sm font-medium ${getStatusColor()}`}>
                {isChecking ? '중복을 확인하는 중입니다...' : statusMsg}
              </p>
            )}
          </div>
        </form>
      </div>

      <div className="border-t border-zinc-100 pt-4">
        <div>
          <h3 className="text-lg font-bold text-zinc-900">로그인 정보</h3>
          <p className="mt-1 text-sm text-zinc-500">오트밀 서비스에 연결된 소셜 계정 정보입니다.</p>
        </div>

        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div>
            <h4 className="text-lg font-bold text-zinc-900">
              {profile?.provider === 'KAKAO'
                ? 'Kakao'
                : profile?.provider === 'NAVER'
                  ? 'Naver'
                  : profile?.provider === 'GOOGLE'
                    ? 'Google'
                    : 'Other'}{' '}
              연동 로그인
            </h4>
            <p className="mt-1.5 text-sm text-zinc-500">
              개인정보 보호를 위해 소셜 이메일 정보는 수집하지 않습니다.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
