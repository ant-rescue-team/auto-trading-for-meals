'use client';

import { loginWithKakao, loginWithNaver, loginWithGoogle } from '@/domains/auth/api/authApi';
import Image from 'next/image';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf9f8]">
      <div className="flex w-full max-w-sm flex-col items-center gap-8 rounded-3xl border border-zinc-100 bg-white px-10 py-12 shadow-xl">
        {/* 로고 */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative mb-2 h-16 w-16">
            <Image src="/logo.jpg" alt="오트밀 로고" fill className="rounded-2xl object-cover" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#5C4033]">오트밀</h1>
          <p className="text-sm font-medium text-zinc-500">
            나의 전략으로 자동화 트레이딩을 시작하세요.
          </p>
        </div>

        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-zinc-200 to-transparent" />

        {/* 소셜 로그인 버튼들 */}
        <div className="flex w-full flex-col gap-3">
          {/* 카카오 로그인 */}
          <button
            onClick={loginWithKakao}
            className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#FEE500] px-6 py-4 text-sm font-bold text-[#191919] shadow-sm transition-all duration-200 hover:bg-[#F5DC00] active:scale-[0.98]"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 4C6.48 4 2 7.58 2 12c0 2.84 1.8 5.32 4.38 6.77L5 22.5c-.07.25.21.45.42.32l4.83-3.04c.56.05 1.13.08 1.75.08 5.52 0 10-3.48 10-8s-4.48-8-10-8Z"
                fill="#3C1E1E"
              />
            </svg>
            카카오로 계속하기
          </button>

          {/* 네이버 로그인 */}
          <button
            onClick={loginWithNaver}
            className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#03C75A] px-6 py-4 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#02b351] active:scale-[0.98]"
          >
            <svg
              width="18"
              height="18"
              viewBox="-5 -5 42 42"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M21.697 17.127L9.833 0H0V32H10.301L10.303 14.873L22.166 32H32V0H21.697V17.127Z"
                fill="white"
              />
            </svg>
            네이버로 계속하기
          </button>

          {/* 구글 로그인 */}
          <button
            onClick={loginWithGoogle}
            className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white px-6 py-4 text-sm font-bold text-[#3c4043] shadow-sm transition-all duration-200 hover:bg-zinc-50 active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-5.38z"
                fill="#EA4335"
              />
            </svg>
            Google로 계속하기
          </button>
        </div>

        <p className="text-center text-[13px] leading-relaxed text-zinc-400">
          로그인 시 서비스 <span className="cursor-pointer underline">이용약관</span> 및<br />{' '}
          <span className="cursor-pointer underline">개인정보처리방침</span>에 동의하게 됩니다.
        </p>
      </div>
    </div>
  );
}
