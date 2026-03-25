'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Share2,
  Clock,
  Eye,
  Heart,
  MessageSquare,
  Pencil,
  Trash2,
  Loader2,
} from 'lucide-react';
import CommentList from '@/domains/community/components/CommentList';
import ConfirmModal from '@/components/common/ConfirmModal';
import EditPostModal from '@/domains/community/components/EditPostModal';
import StrategyShareCard from '@/domains/community/components/StrategyShareCard';
import {
  usePostDetail,
  useDeletePost,
  useToggleLike,
} from '@/domains/community/hooks/useCommunity';
import { API_TO_CATEGORY } from '@/domains/community/constants/community';

function formatTime(isoStr: string) {
  const d = new Date(isoStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}

// ── 커스텀 마크다운 렌더러 ────────────────────────────────────
function renderContentLine(line: string, i: number) {
  const trimmed = line.trim();
  if (trimmed.startsWith('[STRATEGY_CARD]') && trimmed.endsWith('[/STRATEGY_CARD]')) {
    const jsonStr = trimmed.replace('[STRATEGY_CARD]', '').replace('[/STRATEGY_CARD]', '');
    return <StrategyShareCard key={i} dataStr={jsonStr} />;
  }

  if (line.startsWith('### ')) {
    return (
      <h3 key={i} className="mt-8 mb-3 flex items-center gap-2 text-xl font-bold text-zinc-900">
        {line.replace('### ', '').replace(/\*\*(.*?)\*\*/g, '$1')}
      </h3>
    );
  }
  if (line.startsWith('#### ')) {
    return (
      <h4 key={i} className="mt-5 mb-2 text-lg font-bold text-[var(--color-oatmeal-brown)]">
        {line.replace('#### ', '')}
      </h4>
    );
  }
  if (line.startsWith('---')) {
    return <hr key={i} className="my-6 border-zinc-200" />;
  }
  if (line.startsWith('- **')) {
    const match = line.match(/^- \*\*(.*?)\*\*: (.*)/);
    if (match) {
      return (
        <li key={i} className="mb-1.5 ml-1 list-inside list-disc text-[15px] text-zinc-700">
          <span className="font-semibold text-zinc-900">{match[1]}:</span> {match[2]}
        </li>
      );
    }
  }
  if (line.startsWith('*💡')) {
    return (
      <div key={i} className="mt-3 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
        <p className="text-[14px] leading-relaxed text-zinc-600">{line.replace(/\*/g, '')}</p>
      </div>
    );
  }
  return (
    <p key={i} className="min-h-[24px]">
      {line}
    </p>
  );
}

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const postId = Number(params.postId);

  const { data: post, isLoading } = usePostDetail(postId);
  const deletePostMutation = useDeletePost();
  const likeMutation = useToggleLike(postId);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const showToastMsg = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    showToastMsg('링크가 복사되었습니다.');
  };

  // 수정/삭제: 내 글이 아니면 토스트
  const handleEditClick = () => {
    if (!post?.isOwner) {
      showToastMsg('본인의 게시글만 수정할 수 있습니다.');
      return;
    }
    setIsEditModalOpen(true);
  };

  const handleDeleteClick = () => {
    if (!post?.isOwner) {
      showToastMsg('본인의 게시글만 삭제할 수 있습니다.');
      return;
    }
    setIsDeleteModalOpen(true);
  };

  const handleDeletePost = () => {
    deletePostMutation.mutate(postId, {
      onSuccess: () => {
        setIsDeleteModalOpen(false);
        router.push('/community');
      },
    });
  };

  const handleLikeToggle = () => {
    likeMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex h-[50vh] flex-1 items-center justify-center">
        <Loader2 className="text-oatmeal-brown h-10 w-10 animate-spin" />
      </div>
    );
  }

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

  const korean = API_TO_CATEGORY[post.category] || post.category;
  let displayTitle = post.title;
  let subCategoryBadge: string | null = null;
  const match = post.title.match(/^\[(.*?)\]\s*(.*)$/);
  if (match) {
    subCategoryBadge = match[1];
    displayTitle = match[2];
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
            className={`rounded-full border px-3.5 py-1 text-sm font-bold ${korean === '전략' ? 'border-[#fee2e2] bg-[#fee2e2] text-[#ef4444]' : korean === '종목토론' ? 'border-blue-100 bg-blue-100 text-blue-700' : 'border-purple-100 bg-purple-100 text-purple-700'}`}
          >
            {korean}
          </span>
          {subCategoryBadge && (
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1 text-sm font-bold text-zinc-600">
              {subCategoryBadge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-zinc-500">
          <button
            onClick={handleShare}
            className="rounded-full p-2 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
            title="공유"
          >
            <Share2 size={20} strokeWidth={2.5} />
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={handleEditClick}
              className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
              title="수정"
            >
              <Pencil size={18} />
            </button>
            <button
              onClick={handleDeleteClick}
              className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-[#fee2e2] hover:text-[#ef4444]"
              title="삭제"
            >
              <Trash2 size={18} />
            </button>
          </div>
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
                  <Clock size={14} /> {formatTime(post.time)}
                </span>
                <span className="flex items-center gap-1">
                  <Eye size={14} /> {post.views}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Title */}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900">
          {displayTitle}
        </h1>

        {/* Content Body */}
        <div className="min-h-[60px] text-[17px] leading-relaxed text-zinc-800">
          {post.content.split('\n').map((line, i) => renderContentLine(line, i))}
        </div>

        {/* Interaction Buttons */}
        <div className="mt-2 flex items-center gap-3 border-t border-zinc-100/80 pt-6">
          <button
            onClick={handleLikeToggle}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[14px] font-bold shadow-sm transition-all ${
              post.isLiked
                ? 'border-red-300 bg-red-50 text-red-500'
                : 'border-zinc-200/80 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <Heart
              size={18}
              className={post.isLiked ? 'fill-red-500 text-red-500' : 'text-zinc-400'}
            />{' '}
            {post.likes} 좋아요
          </button>
          <button className="flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-4 py-2.5 text-[14px] font-bold text-zinc-600 shadow-sm transition-colors hover:bg-zinc-100">
            <MessageSquare size={18} className="text-zinc-400" /> {post.comments} 댓글
          </button>
        </div>
      </div>

      {/* Comments Section */}
      <div className="mt-6">
        <CommentList postId={postId} comments={post.commentsList || []} postAuthor={post.author} />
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
          {toastMessage}
        </div>
      )}
    </div>
  );
}
