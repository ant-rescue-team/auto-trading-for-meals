'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Share2, Clock, Eye, Heart, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import PerformanceMetricsCards from '@/domains/community/components/PerformanceMetricsCards';
import CommentList from '@/domains/community/components/CommentList';
import ConfirmModal from '@/components/common/ConfirmModal';
import EditPostModal from '@/domains/community/components/EditPostModal';
import { useCommunityStore } from '@/domains/community/store/communityStore';

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const postId = params.postId as string;
  const { posts, deletePost } = useCommunityStore();
  const post = posts.find((p) => p.id === Number(postId));

  const isOwner = true; // Use this to toggle ownership condition
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post?.likes || 0);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleDeletePost = () => {
    deletePost(Number(postId));
    setIsDeleteModalOpen(false);
    router.push('/community');
  };

  if (!post) {
    return (
      <div className="flex h-[50vh] flex-1 flex-col items-center justify-center p-8">
        <h2 className="text-xl font-bold text-zinc-900">게시글을 찾을 수 없습니다.</h2>
        <button
          onClick={() => router.push('/community')}
          className="mt-4 rounded-xl bg-zinc-100 px-6 py-2.5 font-bold text-zinc-600 transition-colors hover:bg-zinc-200"
        >
          목록으로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 p-8">
      {/* Top Header */}
      <div className="mb-2 flex items-center justify-between px-2">
        <div className="flex items-center gap-4">
          <Link
            href="/community"
            className="hover:bg-oatmeal-green hover:text-oatmeal-brown flex items-center gap-2 rounded-full bg-zinc-100 py-1.5 pr-4 pl-3 text-[17px] font-bold text-zinc-600 transition-colors"
          >
            <ArrowLeft size={18} strokeWidth={2.5} />
            커뮤니티
          </Link>
          <span
            className={`rounded-full border px-3.5 py-1 text-sm font-bold ${post.category === '전략' ? 'border-[#fee2e2] bg-[#fee2e2] text-[#ef4444]' : post.category === '종목토론' ? 'border-blue-100 bg-blue-100 text-blue-700' : 'border-purple-100 bg-purple-100 text-purple-700'}`}
          >
            {post.category}
          </span>
        </div>
        <div className="flex items-center gap-2 text-zinc-500">
          <button
            onClick={handleShare}
            className="rounded-full p-2 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
            title="공유"
          >
            <Share2 size={20} strokeWidth={2.5} />
          </button>

          {isOwner && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
                title="수정"
              >
                <Pencil size={18} />
              </button>
              <button
                onClick={() => setIsDeleteModalOpen(true)}
                className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-[#fee2e2] hover:text-[#ef4444]"
                title="삭제"
              >
                <Trash2 size={18} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Card */}
      <div className="flex flex-col gap-6 rounded-[20px] border border-zinc-200 bg-white p-8 shadow-sm">
        {/* User Info */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-[17px] font-bold text-zinc-900">{post.author}</span>
              <div className="flex items-center gap-2.5 text-[13px] font-medium text-zinc-400">
                <span className="flex items-center gap-1">
                  <Clock size={14} /> {post.time}
                </span>
                <span className="flex items-center gap-1">
                  <Eye size={14} /> {post.views}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Title */}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900">{post.title}</h1>

        {/* Strategy Metrics */}
        {post.category === '전략' && <PerformanceMetricsCards />}

        {/* Content Body */}
        <div className="min-h-[60px] text-[17px] leading-relaxed whitespace-pre-wrap text-zinc-800">
          {post.content}
        </div>

        {/* Interaction Buttons */}
        <div className="mt-2 flex items-center gap-3 border-t border-zinc-100/80 pt-6">
          <button
            onClick={() => {
              setIsLiked(!isLiked);
              setLikeCount((prev: number) => (isLiked ? prev - 1 : prev + 1));
            }}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[14px] font-bold shadow-sm transition-colors ${
              isLiked
                ? 'border-red-200 bg-red-50 text-red-500'
                : 'border-zinc-200/80 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <Heart size={18} className={isLiked ? 'fill-current text-red-500' : 'text-zinc-400'} />{' '}
            {likeCount} 좋아요
          </button>
          <button className="flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-4 py-2.5 text-[14px] font-bold text-zinc-600 shadow-sm transition-colors hover:bg-zinc-100">
            <MessageSquare size={18} className="text-zinc-400" /> {post.comments} 댓글
          </button>
        </div>
      </div>

      {/* Comments Section */}
      <div className="mt-6">
        <CommentList />
      </div>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="게시글 삭제"
        message={`정말 이 게시글을 삭제하시겠습니까?\n삭제된 게시글은 복구할 수 없습니다.`}
        onConfirm={handleDeletePost}
        onCancel={() => setIsDeleteModalOpen(false)}
      />

      {/* Editing uses dedicated EditPostModal */}
      {isEditModalOpen && (
        <EditPostModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          post={post}
        />
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="animate-in slide-in-from-bottom-5 fade-in fixed right-8 bottom-8 z-[100] rounded-xl bg-zinc-800 px-6 py-3 text-[15px] font-medium text-white shadow-lg duration-300">
          링크가 복사되었습니다.
        </div>
      )}
    </div>
  );
}
