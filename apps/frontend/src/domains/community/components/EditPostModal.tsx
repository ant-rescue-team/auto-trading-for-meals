import React, { useState, useEffect } from 'react';
import { X, ChevronDown, FlaskConical, AlertCircle } from 'lucide-react';
import { Post, useCommunityStore } from '@/domains/community/store/communityStore';
import { COMMUNITY_STRATEGIES } from '../constants/community';

interface EditPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: Post;
}

export default function EditPostModal({ isOpen, onClose, post }: EditPostModalProps) {
  const { updatePost } = useCommunityStore();

  const [category, setCategory] = useState(post.category);
  const [title, setTitle] = useState(post.title);
  const [content, setContent] = useState(post.content);

  const [isStrategyDropdownOpen, setIsStrategyDropdownOpen] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState<string>('');
  const [selectedReturn, setSelectedReturn] = useState<string>(post.roi || '');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSave = () => {
    if (!title.trim() || !content.trim()) {
      setError('제목과 내용은 필수 입력 항목입니다.');
      return;
    }

    setError('');

    updatePost(post.id, {
      category,
      title: title.trim(),
      content: content.trim(),
      ...(selectedStrategy ? { roi: selectedReturn || undefined } : {}),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      {/* Modal Container */}
      <div
        className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-[#f8f6f0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-1 text-zinc-400 transition-colors hover:text-zinc-600"
        >
          <X size={24} />
        </button>

        {/* Modal Header */}
        <div className="border-b border-zinc-200/50 px-8 pt-8 pb-6">
          <h2 className="mb-1.5 text-[24px] font-bold text-zinc-900">게시글 수정</h2>
          <p className="text-[15px] font-medium text-zinc-500">
            작성하신 게시글의 내용을 수정합니다.
          </p>
        </div>

        {/* Modal Body */}
        <div className="flex max-h-[70vh] flex-col gap-6 overflow-y-auto px-8 py-6">
          {/* Row: Category & Strategy Select */}
          <div className="flex gap-6">
            <div className="flex flex-1 flex-col gap-2">
              <label className="text-[15px] font-bold text-zinc-900">카테고리</label>
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="focus:ring-oatmeal-brown/30 w-full appearance-none rounded-xl border border-zinc-200 bg-white px-4 py-3 font-medium text-zinc-800 focus:ring-2 focus:outline-none"
                >
                  <option value="전략">전략</option>
                  <option value="종목토론">종목토론</option>
                  <option value="질문">질문</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-zinc-400"
                  size={20}
                />
              </div>
            </div>

            <div className="relative flex flex-1 flex-col gap-2">
              <label className="flex items-center gap-1.5 text-[15px] font-bold text-zinc-900">
                <FlaskConical size={16} className="text-oatmeal-brown" />
                전략 수익률 첨부 <span className="font-normal text-zinc-400">(선택)</span>
              </label>
              <div
                className="relative cursor-pointer"
                onClick={() => setIsStrategyDropdownOpen(!isStrategyDropdownOpen)}
              >
                <div
                  className={`w-full border bg-white ${isStrategyDropdownOpen ? 'border-oatmeal-brown ring-oatmeal-brown/20 ring-2' : 'border-zinc-200'} flex items-center justify-between rounded-xl px-4 py-3 font-medium text-zinc-800 transition-all`}
                >
                  <span>{selectedStrategy || '전략 선택...'}</span>
                  <ChevronDown
                    className={`text-zinc-400 transition-transform ${isStrategyDropdownOpen ? 'rotate-180' : ''}`}
                    size={20}
                  />
                </div>

                {isStrategyDropdownOpen && (
                  <div className="absolute top-full left-0 z-50 mt-2 w-full overflow-hidden rounded-xl border border-zinc-200 bg-[#f8f6f0] p-1.5 text-[15px] font-medium shadow-lg">
                    <div
                      className="cursor-pointer rounded-lg px-4 py-3 text-zinc-600 transition-colors hover:bg-zinc-200/50"
                      onClick={() => {
                        setSelectedStrategy('');
                        setIsStrategyDropdownOpen(false);
                      }}
                    >
                      선택 안함
                    </div>
                    {COMMUNITY_STRATEGIES.map((strategy, idx) => (
                      <div
                        key={idx}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-4 py-3 transition-colors hover:bg-zinc-200/50"
                        onClick={() => {
                          setSelectedStrategy(strategy.title);
                          setSelectedReturn(strategy.return);
                          setIsStrategyDropdownOpen(false);
                        }}
                      >
                        <span className="text-zinc-800">{strategy.title}</span>
                        <span
                          className={`font-bold ${strategy.type === 'positive' ? 'text-[#ef4444]' : 'text-[#0284c7]'}`}
                        >
                          {strategy.return}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="flex flex-col gap-2">
            <label className="text-[15px] font-bold text-zinc-900">제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="게시글 제목을 입력하세요"
              className="focus:ring-oatmeal-brown/30 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3.5 font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
            />
          </div>

          {/* Content */}
          <div className="flex flex-col gap-2">
            <label className="text-[15px] font-bold text-zinc-900">내용</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="상세한 내용을 입력하세요..."
              className="focus:ring-oatmeal-brown/30 min-h-[200px] w-full resize-none rounded-xl border border-zinc-200 bg-white px-4 py-4 leading-relaxed font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
            />
            {/* Error Message */}
            {error && (
              <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-red-100 bg-red-50/80 p-3 text-sm font-bold text-red-500">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end gap-3 border-t border-zinc-200/50 bg-[#f8f6f0] px-8 py-6">
          <button
            onClick={onClose}
            className="rounded-xl px-6 py-2.5 font-bold text-zinc-600 transition-colors hover:bg-zinc-200/50"
          >
            취소
          </button>
          <button
            onClick={handleSave}
            className="bg-oatmeal-brown rounded-xl px-8 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-[#6b5f42]"
          >
            수정 완료
          </button>
        </div>
      </div>
    </div>
  );
}
