'use client';

import React, { useState } from 'react';
import CommunityTabs from '@/domains/community/components/CommunityTabs';
import PostCard from '@/domains/community/components/PostCard';
import NewPostModal from '@/domains/community/components/NewPostModal';
import { Search, Plus, MessageCircle } from 'lucide-react';
import { useCommunityStore } from '@/domains/community/store/communityStore';

export default function CommunityPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('전체');
  const posts = useCommunityStore((state) => state.posts);

  const filteredPosts =
    activeTab === '전체' ? posts : posts.filter((post) => post.category === activeTab);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-8">
      {/* Page Header */}
      <div className="mb-2 flex items-end justify-between">
        <div>
          <h1 className="mb-1 flex items-center gap-2 text-[28px] font-bold text-zinc-900">
            <MessageCircle className="text-oatmeal-brown h-7 w-7" />
            커뮤니티
          </h1>
          <p className="text-sm font-medium text-zinc-500">전략과 종목에 대해 의견을 나누세요</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-oatmeal-brown flex items-center justify-center gap-1.5 rounded px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#6b5f42]"
        >
          <Plus size={18} />새 글 작성
        </button>
      </div>

      {/* Search Bar for Community */}
      <div className="relative w-full overflow-hidden rounded-lg border border-zinc-200 shadow-sm">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
          <Search className="h-5 w-5 text-zinc-400" />
        </div>
        <input
          type="text"
          placeholder="글 제목이나 내용으로 검색..."
          className="focus:ring-oatmeal-brown focus:border-oatmeal-brown w-full bg-white py-3.5 pr-4 pl-10 text-[15px] text-zinc-800 placeholder-zinc-400 transition-all focus:ring-1 focus:outline-none"
        />
      </div>

      {/* Tabs */}
      <CommunityTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Post List */}
      <div className="mt-2 flex flex-col gap-4">
        {filteredPosts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>

      <NewPostModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}
