import React, { useState, KeyboardEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import ConfirmModal from '@/components/common/ConfirmModal';

interface Comment {
  id: number;
  author: string;
  content: string;
  time: string;
}

export default function CommentList() {
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');
  const [commentToDelete, setCommentToDelete] = useState<number | null>(null);

  const submitComment = () => {
    if (!commentText.trim()) return;

    const newComment: Comment = {
      id: Date.now(),
      author: '나',
      content: commentText.trim(),
      time: '방금 전',
    };

    setComments([...comments, newComment]);
    setCommentText(''); // Clear input
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // If Enter is pressed WITHOUT shift/ctrl, submit comment
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault(); // Prevent default new line
      submitComment();
    }
  };

  const openDeleteModal = (id: number) => {
    setCommentToDelete(id);
  };

  const deleteComment = () => {
    if (commentToDelete !== null) {
      setComments(comments.filter((c) => c.id !== commentToDelete));
      setCommentToDelete(null);
    }
  };

  const startEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
  };

  const saveEdit = (id: number) => {
    if (!editContent.trim()) return;
    setComments(comments.map((c) => (c.id === id ? { ...c, content: editContent.trim() } : c)));
    setEditingId(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="mb-2 text-lg font-bold text-zinc-900">댓글 {comments.length}</h3>

      {/* Render Comments First */}
      {comments.length > 0 && (
        <div className="mb-2 flex flex-col gap-4">
          {comments.map((c) => (
            <div
              key={c.id}
              className="group relative flex gap-4 rounded-[20px] border border-zinc-200/60 bg-white p-6"
            >
              <div className="bg-oatmeal-green text-oatmeal-brown flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full pb-0.5 font-bold">
                {c.author}
              </div>
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-900">{c.author}</span>
                  <span className="text-xs text-zinc-400">{c.time}</span>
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
                    onClick={() => openDeleteModal(c.id)}
                    className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-[#fee2e2] hover:text-[#ef4444]"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Comment Input Box (Below comments) */}
      <div className="flex gap-4 rounded-[20px] border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="bg-oatmeal-green text-oatmeal-brown flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full pb-0.5 font-bold">
          나
        </div>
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
              className="bg-oatmeal-brown rounded-xl px-6 py-2 font-bold text-white shadow-sm transition-colors hover:bg-[#6b5f42]"
            >
              댓글 등록
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={commentToDelete !== null}
        title="댓글 삭제"
        message={`정말 이 댓글을 삭제하시겠습니까? \n삭제된 댓글은 복구할 수 없습니다.`}
        onConfirm={deleteComment}
        onCancel={() => setCommentToDelete(null)}
      />
    </div>
  );
}
