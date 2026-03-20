'use client';

import React, { useState } from 'react';
import { X, ChevronDown, FlaskConical, AlertCircle, Loader2 } from 'lucide-react';
import { useCreatePost, useMyStrategies } from '@/domains/community/hooks/useCommunity';
import { toApiCategory } from '../types/community';

interface NewPostModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NewPostModal({ isOpen, onClose }: NewPostModalProps) {
  const createPostMutation = useCreatePost();
  const { data: strategies = [], isLoading: strategiesLoading } = useMyStrategies();

  const [isStrategyDropdownOpen, setIsStrategyDropdownOpen] = useState(false);
  const [selectedStrategyId, setSelectedStrategyId] = useState<number | null>(null);
  const [selectedStrategyName, setSelectedStrategyName] = useState<string>('');

  const [category, setCategory] = useState('전략');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (!title.trim() || !content.trim()) {
      setError('제목과 내용은 필수 입력 항목입니다.');
      return;
    }

    setError('');
    createPostMutation.mutate(
      {
        category: toApiCategory(category),
        title: title.trim(),
        content: content.trim(),
        portfolioId: selectedStrategyId,
      },
      {
        onSuccess: () => {
          setTitle('');
          setContent('');
          setCategory('전략');
          setSelectedStrategyId(null);
          setSelectedStrategyName('');
          onClose();
        },
        onError: (err: unknown) => {
          console.error('[CreatePost Error]', err);
          setError('게시글 등록에 실패했습니다. 다시 시도해 주세요.');
        },
      },
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-[24px] bg-[#f8f6f0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-1 text-zinc-400 transition-colors hover:text-zinc-600"
        >
          <X size={24} />
        </button>

        <div className="border-b border-zinc-200/50 px-8 pt-8 pb-6">
          <h2 className="mb-1.5 text-[24px] font-bold text-zinc-900">새 글 작성</h2>
          <p className="text-[15px] font-medium text-zinc-500">
            전략, 종목, 또는 투자 관련 주제로 게시글을 작성하세요
          </p>
        </div>

        <div className="flex max-h-[70vh] flex-col gap-6 overflow-y-auto px-8 py-6">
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
                  <option value="자유">자유</option>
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
                전략 선택 <span className="font-normal text-zinc-400">(선택)</span>
              </label>
              <div
                className="relative cursor-pointer"
                onClick={() => setIsStrategyDropdownOpen(!isStrategyDropdownOpen)}
              >
                <div
                  className={`w-full border bg-white ${isStrategyDropdownOpen ? 'border-oatmeal-brown ring-oatmeal-brown/20 ring-2' : 'border-zinc-200'} flex items-center justify-between rounded-xl px-4 py-3 font-medium text-zinc-800 transition-all`}
                >
                  <span>{selectedStrategyName || '전략 선택...'}</span>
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
                        setSelectedStrategyId(null);
                        setSelectedStrategyName('');
                        setIsStrategyDropdownOpen(false);
                      }}
                    >
                      선택 안함
                    </div>
                    {strategiesLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                      </div>
                    ) : strategies.length === 0 ? (
                      <div className="px-4 py-3 text-zinc-400">저장된 전략이 없습니다</div>
                    ) : (
                      strategies.map((strategy) => (
                        <div
                          key={strategy.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-4 py-3 transition-colors hover:bg-zinc-200/50"
                          onClick={() => {
                            setSelectedStrategyId(strategy.id);
                            setSelectedStrategyName(strategy.name);
                            setIsStrategyDropdownOpen(false);
                          }}
                        >
                          <span className="text-zinc-800">{strategy.name}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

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

          <div className="flex flex-col gap-2">
            <label className="text-[15px] font-bold text-zinc-900">내용</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="상세한 내용을 입력하세요..."
              className="focus:ring-oatmeal-brown/30 min-h-[200px] w-full resize-none rounded-xl border border-zinc-200 bg-white px-4 py-4 leading-relaxed font-medium text-zinc-900 placeholder-zinc-400 focus:ring-2 focus:outline-none"
            />
            {error && (
              <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-red-100 bg-red-50/80 p-3 text-sm font-bold text-red-500">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-zinc-200/50 bg-[#f8f6f0] px-8 py-6">
          <button
            onClick={onClose}
            className="rounded-xl px-6 py-2.5 font-bold text-zinc-600 transition-colors hover:bg-zinc-200/50"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={createPostMutation.isPending}
            className="bg-oatmeal-brown rounded-xl px-8 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-[#6b5f42] disabled:opacity-50"
          >
            {createPostMutation.isPending ? '게시 중...' : '게시하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
