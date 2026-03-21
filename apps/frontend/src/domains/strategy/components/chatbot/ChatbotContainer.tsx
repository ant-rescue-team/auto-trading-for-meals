'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useChatStore } from '../../store/useChatStore';
import { RecommendedStrategy, chatbotApi } from '../../api/chatbotApi';
import { ChatMessage } from '@/domains/strategy/components/chatbot/ChatMessage';
import { StrategyPreviewCard } from '@/domains/strategy/components/chatbot/StrategyPreviewCard';

interface ChatbotContainerProps {
  strategyId?: string;
  strategyContext?: string;
  onApplyStrategy?: (
    strategy: RecommendedStrategy,
    action: 'overwrite' | 'new',
    targetId?: string,
  ) => void;
  templateOptions?: Record<string, import('@/domains/strategy/types').FilterTemplateOption[]>;
}

export const ChatbotContainer: React.FC<ChatbotContainerProps> = ({
  strategyId,
  strategyContext,
  onApplyStrategy,
  templateOptions,
}) => {
  const {
    messages,
    isOpen,
    isPending,
    setIsOpen,
    setIsPending,
    addMessage,
    clearMessages,
    setLastStrategyId,
    lastStrategyId,
  } = useChatStore();

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [position, setPosition] = useState({ x: 20, y: 20 });

  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startPosX: number;
    startPosY: number;
    hasMoved: boolean;
  } | null>(null);
  const startRequestRef = useRef(false);

  const handleStart = React.useCallback(
    async (targetId?: string) => {
      const idToUse = targetId || strategyId || 'NONE';
      if (startRequestRef.current) return;

      startRequestRef.current = true;
      setIsPending(true);
      setLastStrategyId(idToUse);

      try {
        const response = await chatbotApi.sendMessage({
          purpose: 'START',
          strategyId: idToUse,
          strategyContext,
        });

        if (response.success) {
          addMessage({
            role: 'assistant',
            content: response.data.aiMessage,
            recommendedStrategy: response.data.recommendedStrategy || undefined,
          });
        }
      } catch (error) {
        console.error('Chatbot Start Error:', error);
        addMessage({
          role: 'assistant',
          content: '안녕하세요! 통신 연결에 문제가 발생했습니다. 나중에 다시 시도해 주세요.',
        });
      } finally {
        setIsPending(false);
        startRequestRef.current = false;
      }
    },
    [strategyId, strategyContext, addMessage, setIsPending, setLastStrategyId],
  );

  const handleSend = async () => {
    if (!input.trim() || isPending) return;

    const userMessage = input.trim();
    setInput('');

    addMessage({
      role: 'user',
      content: userMessage,
    });

    setIsPending(true);
    try {
      const response = await chatbotApi.sendMessage({
        purpose: 'TALK',
        message: userMessage,
        strategyId: strategyId || 'NONE',
        strategyContext,
      });

      if (response.success) {
        addMessage({
          role: 'assistant',
          content: response.data.aiMessage,
          recommendedStrategy: response.data.recommendedStrategy || undefined,
        });
      }
    } catch (error) {
      console.error('Chatbot Send Error:', error);
      addMessage({
        role: 'assistant',
        content: '오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      });
    } finally {
      setIsPending(false);
    }
  };

  useEffect(() => {
    const scrollToBottom = () => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    };

    scrollToBottom();
    const timer = setTimeout(scrollToBottom, 50);
    return () => clearTimeout(timer);
  }, [messages, isPending, isOpen]);

  // Window-level listeners for smooth dragging
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;

      const dx = dragRef.current.startX - e.clientX;
      const dy = dragRef.current.startY - e.clientY;

      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        dragRef.current.hasMoved = true;
      }
      let newX = dragRef.current.startPosX + dx;
      let newY = dragRef.current.startPosY + dy;

      newX = Math.max(10, Math.min(window.innerWidth - 80, newX));
      newY = Math.max(10, Math.min(window.innerHeight - 80, newY));

      setPosition({ x: newX, y: newY });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      if (isOpen) {
        setPosition((prev) => {
          if (typeof window !== 'undefined') {
            const clampedX = Math.max(20, Math.min(prev.x, window.innerWidth - 420));
            const clampedY = Math.max(20, Math.min(prev.y, window.innerHeight - 690));
            return { x: clampedX, y: clampedY };
          }
          return prev;
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const effectiveStrategyId = strategyId || 'NONE';

    if (effectiveStrategyId !== lastStrategyId) {
      if (isPending) {
        setLastStrategyId(effectiveStrategyId);
      } else {
        setLastStrategyId(effectiveStrategyId);
        setTimeout(() => {
          handleStart(effectiveStrategyId);
        }, 0);
      }
    } else if (messages.length === 0 && !isPending) {
      setTimeout(() => {
        handleStart(effectiveStrategyId);
      }, 0);
    }
  }, [
    isOpen,
    strategyId,
    lastStrategyId,
    messages.length,
    isPending,
    handleStart,
    setLastStrategyId,
  ]);

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {/* Draggable FAB */}
      <div
        className="pointer-events-auto absolute cursor-move transition-transform active:scale-95"
        style={{ right: `${position.x}px`, bottom: `${position.y}px` }}
        onMouseDown={(e) => {
          setIsDragging(true);
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            startPosX: position.x,
            startPosY: position.y,
            hasMoved: false,
          };
        }}
      >
        <button
          onClick={() => {
            if (dragRef.current?.hasMoved) return;
            if (!isOpen) {
              if (typeof window !== 'undefined') {
                const clampedX = Math.max(20, Math.min(position.x, window.innerWidth - 420));
                // 600px max height + 70px FAB height + 20px padding = 690px
                const clampedY = Math.max(20, Math.min(position.y, window.innerHeight - 690));
                setPosition({ x: clampedX, y: clampedY });
              }
            }
            setIsOpen(!isOpen);
          }}
          className={`flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border border-black bg-[#f5f6fc] transition-all duration-300 hover:shadow-lg ${
            isOpen ? 'rotate-90' : 'hover:scale-105'
          } ${isDragging ? 'scale-110' : ''}`}
        >
          {isOpen ? (
            <X className="h-6 w-6 text-slate-700" />
          ) : (
            <Image
              src="/babbory.png"
              alt="Chatbot Icon"
              width={48}
              height={48}
              className="pointer-events-none h-12 w-12 rounded-full object-contain"
            />
          )}
        </button>
      </div>

      {/* Chat Modal */}
      {isOpen && (
        <div
          className="shadow-3xl pointer-events-auto absolute flex scale-100 transform flex-col overflow-hidden rounded-2xl border border-[#e0daca] bg-[#f5f2e6] transition-all duration-300"
          style={{
            right: `${typeof window !== 'undefined' ? Math.max(20, Math.min(position.x, window.innerWidth - 420)) : position.x}px`,
            bottom: `${typeof window !== 'undefined' ? Math.max(20, Math.min(position.y + 70, window.innerHeight - 620)) : position.y + 70}px`,
            width: '400px',
            maxHeight: '600px',
            height: 'calc(100vh - 120px)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#e0daca] bg-[#ece6cc] px-4 py-3 text-slate-800">
            <div className="flex items-center gap-2">
              <Image
                src="/babbory.png"
                alt="Babbory"
                width={24}
                height={24}
                className="h-6 w-6 object-contain"
              />
              <span className="text-sm font-semibold">Babbory AI 투자 비서</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={clearMessages}
                className="rounded p-1 transition-colors hover:bg-black/5"
                title="대화 내역 삭제"
              >
                <Trash2 className="h-4 w-4 text-slate-600" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="rounded p-1 transition-colors hover:bg-black/5"
                title="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-transparent p-4">
            {messages.map((msg) => (
              <div key={msg.id} className="space-y-4">
                <ChatMessage role={msg.role} content={msg.content} />
                {msg.recommendedStrategy && (
                  <StrategyPreviewCard
                    strategy={msg.recommendedStrategy}
                    templateOptions={templateOptions}
                    onApply={() => {
                      onApplyStrategy?.(msg.recommendedStrategy!, 'new');
                    }}
                  />
                )}
              </div>
            ))}
            {isPending && (
              <div className="flex items-center gap-2 text-slate-400">
                <div className="flex gap-1">
                  <span className="animate-bounce">●</span>
                  <span className="animate-bounce delay-100">●</span>
                  <span className="animate-bounce delay-200">●</span>
                </div>
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className="border-t border-[#e0daca] bg-transparent p-4">
            <div className="relative flex items-center">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${e.target.scrollHeight}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (input.trim() && !isPending) {
                      handleSend();
                      setTimeout(() => {
                        if (textareaRef.current) {
                          textareaRef.current.style.height = 'auto';
                        }
                      }, 0);
                    }
                  }
                }}
                placeholder="질문을 입력하세요..."
                rows={1}
                className="hide-scrollbar w-full resize-none overflow-y-auto rounded-xl bg-white/80 px-4 py-3 pr-12 text-sm text-slate-800 placeholder-slate-500 transition-all focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                style={{ maxHeight: '68px', minHeight: '44px' }}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isPending}
                className="absolute right-2 rounded-lg p-2 text-indigo-600 transition-all hover:bg-indigo-50 disabled:opacity-30"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 text-center">
              <p className="text-[11px] font-medium text-slate-500">
                모든 투자 결정의 책임은 사용자 본인에게 있습니다.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
