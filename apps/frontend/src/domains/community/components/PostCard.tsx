'use client';

import React from 'react';
import { Heart, MessageSquare, Eye, TrendingUp, TrendingDown, Zap, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Post } from '../types/community';

export default function PostCard({ post }: { post?: Partial<Post> }) {
  const router = useRouter();
  const {
    author = '김투자',
    category = '전략',
    time = '2시간 전',
    title = 'AI 기반 멀티팩터 전략, 3개월 결과 공유합니다',
    content = '최근 3개월간 운영한 AI 기반 멀티팩터 전략의 결과를 공유합니다. 수익률은 +18.5%, 승률은 65%입니다. 변동성이 심한 장에서도 안정적인 우상향 그래프를 그리고 있습니다. 세부 포트폴리오 비중도 함께...',
    roi = '+18.5%',
    mdd = '-5.2%',
    winRate = '65%',
    likes = 128,
    comments = 3,
    views = '2,340',
    id = 1,
  } = post || {};

  return (
    <div
      onClick={() => router.push(`/community/${id}`)}
      className="group hover:border-oatmeal-brown relative cursor-pointer rounded-[20px] border border-zinc-200 bg-white p-6 shadow-sm transition-all hover:shadow-md"
    >
      <div className="relative z-10 flex flex-col gap-4">
        {/* Header: User Info & Badges */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-900">{author}</span>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span
                className={`rounded-md px-2 py-0.5 ${category === '전략' ? 'bg-[#fee2e2] text-[#ef4444]' : category === '종목토론' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}
              >
                {category}
              </span>
              <span className="ml-1 flex items-center gap-1 text-xs font-normal text-zinc-500">
                <Clock size={12} /> {time}
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="mt-1 flex flex-col gap-2">
          <h2 className="group-hover:text-oatmeal-brown text-[20px] font-bold text-zinc-900 transition-colors">
            {title}
          </h2>
          <p className="line-clamp-2 text-[15px] leading-relaxed text-zinc-600">{content}</p>
        </div>

        {/* Strategy Performance Badges (Only show if strategy category) */}
        {category === '전략' && (
          <div className="mt-1 flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-lg bg-[#fee2e2] px-3 py-1.5 text-sm font-semibold text-[#ef4444]">
              <TrendingUp size={16} strokeWidth={2.5} /> {roi}
            </span>
            <span className="flex items-center gap-1 rounded-lg bg-[#e0f2fe] px-3 py-1.5 text-sm font-semibold text-[#0284c7]">
              <TrendingDown size={16} strokeWidth={2.5} /> {mdd}
            </span>
            <span className="flex items-center gap-1 rounded-lg bg-[#dcfce7] px-3 py-1.5 text-sm font-semibold text-[#16a34a]">
              <Zap size={16} strokeWidth={2.5} fill="currentColor" /> {winRate}
            </span>
          </div>
        )}

        {/* Footer: Interaction Stats */}
        <div className="mt-2 flex items-center justify-between pt-2">
          <div className="flex items-center gap-4 text-[14px] font-medium text-zinc-500">
            <button
              onClick={(e) => e.stopPropagation()}
              className="relative z-20 flex items-center gap-1.5 transition-colors hover:text-zinc-800"
            >
              <Heart size={18} /> {likes}
            </button>
            <button
              onClick={(e) => e.stopPropagation()}
              className="relative z-20 flex items-center gap-1.5 transition-colors hover:text-zinc-800"
            >
              <MessageSquare size={18} /> {comments}
            </button>
            <div className="flex items-center gap-1.5">
              <Eye size={18} /> {views}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
