import React, { useState, KeyboardEvent } from 'react';
import { Pencil, Trash2, CornerDownRight } from 'lucide-react';
import ConfirmModal from '@/components/common/ConfirmModal';
import {
  useAddComment,
  useUpdateComment,
  useDeleteComment,
} from '@/domains/community/hooks/useCommunity';
import type { CommentItem } from '../types/community';

function formatTime(isoStr: string) {
  const d = new Date(isoStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}

interface Props {
  postId: number;
  comments: CommentItem[];
  postAuthor: string;
}

export default function CommentList({ postId, comments, postAuthor }: Props) {
  const [commentText, setCommentText] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');
  const [commentToDelete, setCommentToDelete] = useState<number | null>(null);
  const [replyToId, setReplyToId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  // Custom Toast State
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const showToastMsg = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const addCommentMutation = useAddComment(postId);
  const updateCommentMutation = useUpdateComment(postId);
  const deleteCommentMutation = useDeleteComment(postId);

  // 전체 댓글 수 (대댓글 포함 재귀 카운트)
  const countAll = (items: CommentItem[]): number =>
    items.reduce((acc, c) => acc + 1 + countAll(c.children || []), 0);
  const totalCount = countAll(comments);

  const submitComment = () => {
    if (!commentText.trim()) return;
    addCommentMutation.mutate(
      { content: commentText.trim() },
      { onSuccess: () => setCommentText('') },
    );
  };

  const submitReply = (parentId: number) => {
    if (!replyText.trim()) return;
    addCommentMutation.mutate(
      { content: replyText.trim(), parentId },
      {
        onSuccess: () => {
          setReplyToId(null);
          setReplyText('');
        },
      },
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      submitComment();
    }
  };

  const handleReplyKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>, parentId: number) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      submitReply(parentId);
    }
  };

  const openDeleteModal = (comment: CommentItem) => {
    if (!comment.isOwner) {
      showToastMsg('본인의 댓글만 삭제할 수 있습니다.');
      return;
    }
    setCommentToDelete(comment.id);
  };

  const confirmDelete = () => {
    if (commentToDelete !== null) {
      deleteCommentMutation.mutate(commentToDelete, {
        onSuccess: () => setCommentToDelete(null),
      });
    }
  };

  const startEdit = (comment: CommentItem) => {
    if (!comment.isOwner) {
      showToastMsg('본인의 댓글만 수정할 수 있습니다.');
      return;
    }
    setEditingId(comment.id);
    setEditContent(comment.content);
  };

  const saveEdit = (id: number) => {
    if (!editContent.trim()) return;
    updateCommentMutation.mutate(
      { commentId: id, data: { content: editContent.trim() } },
      { onSuccess: () => setEditingId(null) },
    );
  };

  // ────── 단일 댓글 렌더링 (재귀적으로 대댓글도 렌더링) ──────
  const renderComment = (c: CommentItem, depth: number = 0) => {
    const isReply = depth > 0;

    return (
      <div key={c.id}>
        <div
          className={`group relative flex gap-4 rounded-[20px] border border-zinc-200/60 bg-white p-6 ${
            isReply ? 'ml-10 border-l-4 border-l-zinc-300/60' : ''
          }`}
        >
          {isReply && <CornerDownRight size={16} className="mt-1 shrink-0 text-zinc-400" />}
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-zinc-900">{c.author}</span>
              {c.author === postAuthor && (
                <span className="bg-oatmeal-green text-oatmeal-brown rounded-md px-1.5 py-0.5 text-[11px] font-bold">
                  작성자
                </span>
              )}
              <span className="text-xs text-zinc-400">{formatTime(c.time)}</span>
            </div>

            {editingId === c.id ? (
              <div className="mt-1 flex flex-col gap-2">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="focus:ring-oatmeal-brown/30 min-h-[80px] w-full resize-none rounded-xl border border-zinc-200 bg-[#f8f6f0] px-4 py-3 leading-relaxed font-medium text-zinc-900 focus:ring-2 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setEditingId(null)}
                    className="rounded-lg px-4 py-1.5 text-sm font-bold text-zinc-500 transition-colors hover:bg-zinc-100"
                  >
                    취소
                  </button>
                  <button
                    onClick={() => saveEdit(c.id)}
                    className="bg-oatmeal-brown rounded-lg px-4 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#6b5f42]"
                  >
                    수정 완료
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-zinc-700">
                {c.content}
              </p>
            )}

            {/* 답글 달기 버튼 (최상위 댓글에서만 표시) */}
            {editingId !== c.id && depth === 0 && (
              <button
                onClick={() => {
                  setReplyToId(replyToId === c.id ? null : c.id);
                  setReplyText('');
                }}
                className="mt-1 self-start text-xs font-semibold text-zinc-400 transition-colors hover:text-zinc-600"
              >
                {replyToId === c.id ? '답글 취소' : '답글 달기'}
              </button>
            )}
          </div>

          {/* Edit / Delete Hover Actions */}
          {editingId !== c.id && (
            <div className="absolute top-4 right-4 hidden items-center gap-1 group-hover:flex">
              <button
                onClick={() => startEdit(c)}
                className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
              >
                <Pencil size={16} />
              </button>
              <button
                onClick={() => openDeleteModal(c)}
                className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-[#fee2e2] hover:text-[#ef4444]"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>

        {/* 답글 입력 영역 */}
        {replyToId === c.id && (
          <div className="mt-2 ml-10 flex gap-4 rounded-[20px] border border-zinc-200 bg-white p-4 shadow-sm">
            <CornerDownRight size={16} className="mt-3 shrink-0 text-zinc-400" />
            <div className="flex flex-1 flex-col">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => handleReplyKeyDown(e, c.id)}
                placeholder="답글을 입력하세요..."
                className="focus:ring-oatmeal-brown/30 min-h-[80px] w-full resize-none rounded-xl border border-zinc-200 bg-[#f8f6f0] px-4 py-3 leading-relaxed font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Enter로 등록, Shift+Enter로 줄바꿈
                </span>
                <button
                  onClick={() => submitReply(c.id)}
                  disabled={addCommentMutation.isPending}
                  className="bg-oatmeal-brown rounded-xl px-5 py-1.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#6b5f42] disabled:opacity-50"
                >
                  {addCommentMutation.isPending ? '등록 중...' : '답글 등록'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 대댓글(children) 재귀 렌더링 */}
        {c.children && c.children.length > 0 && (
          <div className="mt-2 flex flex-col gap-2">
            {c.children.map((child) => renderComment(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="mb-2 text-lg font-bold text-zinc-900">댓글 {totalCount}</h3>

      {/* Render Comments (계층형) */}
      {comments.length > 0 && (
        <div className="mb-2 flex flex-col gap-4">{comments.map((c) => renderComment(c, 0))}</div>
      )}

      {/* Comment Input Box (Below comments) */}
      <div className="flex gap-4 rounded-[20px] border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-1 flex-col">
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="의견을 남겨보세요..."
            className="focus:ring-oatmeal-brown/30 min-h-[120px] w-full resize-none rounded-xl border border-zinc-200 bg-[#f8f6f0] px-4 py-4 leading-relaxed font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
          />
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm font-medium text-zinc-400">
              Enter로 등록, Shift+Enter로 줄바꿈
            </span>
            <button
              onClick={submitComment}
              disabled={addCommentMutation.isPending}
              className="bg-oatmeal-brown rounded-xl px-6 py-2 font-bold text-white shadow-sm transition-colors hover:bg-[#6b5f42] disabled:opacity-50"
            >
              {addCommentMutation.isPending ? '등록 중...' : '댓글 등록'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={commentToDelete !== null}
        title="댓글 삭제"
        message={`정말 이 댓글을 삭제하시겠습니까? \n삭제된 댓글은 복구할 수 없습니다.`}
        onConfirm={confirmDelete}
        onCancel={() => setCommentToDelete(null)}
      />

      {/* Toast Notification */}
      {showToast && (
        <div className="animate-in fade-in slide-in-from-bottom-4 fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-zinc-800/90 px-6 py-3 font-medium text-white shadow-lg backdrop-blur-sm">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
