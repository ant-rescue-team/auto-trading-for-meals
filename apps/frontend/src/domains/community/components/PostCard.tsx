'use client';

import React from 'react';
import { Heart, MessageSquare, Eye, TrendingUp, TrendingDown, Zap, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { PostListItem } from '../types/community';
import { API_TO_CATEGORY } from '../constants/community';

function formatTime(isoStr: string) {
  const d = new Date(isoStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}

export default function PostCard({ post }: { post: PostListItem }) {
  const router = useRouter();
  const korean = API_TO_CATEGORY[post.category] || post.category;

  return (
    <div
      onClick={() => router.push(`/community/${post.id}`)}
      className="group hover:border-oatmeal-brown relative cursor-pointer rounded-[20px] border border-zinc-200 bg-white p-6 shadow-sm transition-all hover:shadow-md"
    >
      <div className="relative z-10 flex flex-col gap-4">
        {/* Header: User Info & Badges */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-900">{post.author}</span>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <span
                className={`rounded-md px-2 py-0.5 ${korean === '전략' ? 'bg-[#fee2e2] text-[#ef4444]' : korean === '종목토론' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}
              >
                {korean}
              </span>
              <span className="ml-1 flex items-center gap-1 text-xs font-normal text-zinc-500">
                <Clock size={12} /> {formatTime(post.time)}
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="mt-1 flex flex-col gap-2">
          <h2 className="group-hover:text-oatmeal-brown text-[20px] font-bold text-zinc-900 transition-colors">
            {post.title}
          </h2>
        </div>

        {/* Strategy Performance Badges */}
        {post.certification && (
          <div className="mt-1 flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-lg bg-[#fee2e2] px-3 py-1.5 text-sm font-semibold text-[#ef4444]">
              <TrendingUp size={16} strokeWidth={2.5} /> {post.certification.roi}
            </span>
            <span className="flex items-center gap-1 rounded-lg bg-[#e0f2fe] px-3 py-1.5 text-sm font-semibold text-[#0284c7]">
              <TrendingDown size={16} strokeWidth={2.5} /> {post.certification.mdd}
            </span>
            <span className="flex items-center gap-1 rounded-lg bg-[#dcfce7] px-3 py-1.5 text-sm font-semibold text-[#16a34a]">
              <Zap size={16} strokeWidth={2.5} fill="currentColor" /> {post.certification.winRate}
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
              <Heart size={18} /> {post.likes}
            </button>
            <button
              onClick={(e) => e.stopPropagation()}
              className="relative z-20 flex items-center gap-1.5 transition-colors hover:text-zinc-800"
            >
              <MessageSquare size={18} /> {post.comments}
            </button>
            <div className="flex items-center gap-1.5">
              <Eye size={18} /> {post.views}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
