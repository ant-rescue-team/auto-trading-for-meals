'use client';

import React, { useState, useCallback, useRef } from 'react';
import CommunityTabs from '@/domains/community/components/CommunityTabs';
import PostCard from '@/domains/community/components/PostCard';
import NewPostModal from '@/domains/community/components/NewPostModal';
import { Search, Plus, MessageCircle, Loader2 } from 'lucide-react';
import { usePosts } from '@/domains/community/hooks/useCommunity';
import { toApiCategory } from '@/domains/community/types/community';

export default function CommunityPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('전체');
  const [activeSubTab, setActiveSubTab] = useState('전체');
  const [customStock, setCustomStock] = useState('');

  const apiCategory = activeTab === '전체' ? undefined : toApiCategory(activeTab);

  // 전체 탭일 때는 undefined 전달 (모든 카테고리 조회)
  const postsQuery = usePosts(apiCategory);
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = postsQuery;

  // 무한 스크롤 Observer
  const observerRef = useRef<IntersectionObserver | null>(null);
  const bottomRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (isFetchingNextPage) return;
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage) {
          fetchNextPage();
        }
      });
      if (node) observerRef.current.observe(node);
    },
    [isFetchingNextPage, hasNextPage, fetchNextPage],
  );

  const allPosts = data?.pages.flatMap((page) => page.content) ?? [];

  // 프론트엔드 단에서 제목(prefix) 기반 하위 종목 필터링
  const filteredPosts = allPosts.filter((post) => {
    if (activeSubTab === '전체') return true;
    if (activeSubTab === '개별종목') {
      if (!customStock) return true;
      return post.title.includes(`[${customStock}]`);
    }
    return post.title.includes(`[${activeSubTab}]`);
  });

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
      <CommunityTabs
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setActiveSubTab('전체');
          setCustomStock('');
        }}
        activeSubTab={activeSubTab}
        onSubTabChange={setActiveSubTab}
        customStock={customStock}
        onCustomStockChange={setCustomStock}
      />

      {/* Post List */}
      <div className="mt-2 flex flex-col gap-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="text-oatmeal-brown h-8 w-8 animate-spin" />
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-zinc-400">
            <MessageCircle size={48} className="mb-4 opacity-30" />
            <p className="text-lg font-medium">조회된 게시글이 없습니다</p>
            <p className="text-sm">첫 번째 글을 작성해 보세요!</p>
          </div>
        ) : (
          filteredPosts.map((post) => <PostCard key={post.id} post={post} />)
        )}

        {/* Infinite scroll trigger */}
        <div ref={bottomRef} className="h-4" />
        {isFetchingNextPage && (
          <div className="flex justify-center py-4">
            <Loader2 className="text-oatmeal-brown h-6 w-6 animate-spin" />
          </div>
        )}
      </div>

      <NewPostModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}
