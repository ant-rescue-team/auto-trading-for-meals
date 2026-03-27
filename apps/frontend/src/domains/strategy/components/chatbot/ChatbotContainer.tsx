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
  disableInitialGreeting?: boolean;
  onApplyStrategy?: (
    strategy: RecommendedStrategy,
    action: 'overwrite' | 'new',
    targetId?: string,
  ) => void;
  templateOptions?: Record<string, import('@/domains/strategy/types').FilterTemplateOption[]>;
}

type DragState = {
  startX: number;
  startY: number;
  startPosX: number;
  startPosY: number;
  hasMoved: boolean;
};

export const ChatbotContainer: React.FC<ChatbotContainerProps> = ({
  strategyId,
  strategyContext,
  disableInitialGreeting = false,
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
    updateStreamingMessage,
  } = useChatStore();

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [position, setPosition] = useState({ x: 40, y: 40 });
  const [modalPosition, setModalPosition] = useState({ x: 40, y: 40 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const startRequestRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleStart = React.useCallback(
    async (targetId?: string) => {
      const idToUse = targetId || strategyId || 'NONE';
      if (startRequestRef.current) return;

      startRequestRef.current = true;
      setIsPending(true);
      setLastStrategyId(idToUse);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const msgId = Math.random().toString(36).substring(7);
      addMessage({
        id: msgId,
        role: 'assistant',
        content: '',
      });

      try {
        await chatbotApi.sendStreamMessage(
          {
            purpose: 'START',
            strategyId: idToUse,
            strategyContext,
          },
          (text) => {
            setIsPending(false);
            updateStreamingMessage(msgId, text, true);
          },
          (strategy) => {
            updateStreamingMessage(msgId, '', true, strategy);
          },
          (error) => {
            if (error.name === 'AbortError') return;
            console.error('Chatbot Start Error:', error);
            updateStreamingMessage(
              msgId,
              '\n안녕하세요! 통신 연결에 문제가 발생했습니다. 나중에 다시 시도해 주세요.',
              true,
            );
            setIsPending(false);
          },
          () => {
            setIsPending(false);
            startRequestRef.current = false;
          },
          false,
          controller.signal,
        );
      } catch (error) {
        console.error('Chatbot Start Error:', error);
        setIsPending(false);
        startRequestRef.current = false;
      }
    },
    [
      strategyId,
      strategyContext,
      addMessage,
      setIsPending,
      setLastStrategyId,
      updateStreamingMessage,
    ],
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

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const msgId = Math.random().toString(36).substring(7);
    addMessage({
      id: msgId,
      role: 'assistant',
      content: '',
    });

    try {
      await chatbotApi.sendStreamMessage(
        {
          purpose: 'TALK',
          message: userMessage,
          strategyId: strategyId || 'NONE',
          strategyContext,
        },
        (text) => {
          setIsPending(false);
          updateStreamingMessage(msgId, text, true);
        },
        (strategy) => {
          updateStreamingMessage(msgId, '', true, strategy);
        },
        (error) => {
          if (error.name === 'AbortError') return;
          console.error('Chatbot Send Error:', error);
          setIsPending(false);
          updateStreamingMessage(msgId, '\n오류가 발생했습니다. 잠시 후 다시 시도해 주세요.', true);
        },
        () => {
          setIsPending(false);
        },
        false,
        controller.signal,
      );
    } catch (error) {
      console.error('Chatbot Send Error:', error);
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

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // 드래그 이벤트 리스너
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
            const clampedY = Math.max(20, Math.min(prev.y, window.innerHeight - 790));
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
    if (!isDragging) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModalPosition(position);
    }
  }, [position, isDragging]);

  useEffect(() => {
    if (!isOpen) return;

    const effectiveStrategyId = strategyId || 'NONE';

    if (disableInitialGreeting) {
      if (effectiveStrategyId !== lastStrategyId) {
        setLastStrategyId(effectiveStrategyId);
      }
      return;
    }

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
    disableInitialGreeting,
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
        className="pointer-events-auto absolute transition-transform active:scale-95"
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
          onClick={(e) => {
            if (dragRef.current?.hasMoved) {
              e.preventDefault();
              return;
            }
            if (!isOpen) {
              if (typeof window !== 'undefined') {
                const clampedX = Math.max(20, Math.min(position.x, window.innerWidth - 420));
                const clampedY = Math.max(20, Math.min(position.y, window.innerHeight - 790));
                setPosition({ x: clampedX, y: clampedY });
              }
            }
            setIsOpen(!isOpen);
          }}
          className={`flex h-16 w-16 cursor-pointer items-center justify-center rounded-full bg-[#6F8F5B] shadow-2xl transition-all duration-300 hover:scale-105 hover:shadow-[0_20px_40px_-5px_rgba(0,0,0,0.3)] ${
            isOpen ? 'rotate-90' : 'hover:scale-105'
          } ${isDragging ? 'scale-110 shadow-[0_20px_40px_-5px_rgba(0,0,0,0.4)]' : ''}`}
        >
          {isOpen ? (
            <X className="h-6 w-6 text-white" />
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
      <div
        className={`pointer-events-auto absolute flex w-[400px] flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.12)] transition-all duration-300 ${
          isOpen
            ? 'translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-10 scale-95 opacity-0'
        }`}
        style={{
          right: `${modalPosition.x}px`,
          bottom: `${modalPosition.y + 70}px`,
          height: 'calc(100vh - 120px)',
          maxHeight: '720px',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-[#6F8F5B] px-5 py-4 text-white">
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
              className="rounded-full p-1.5 text-white/80 transition-colors hover:bg-white/10"
              title="대화 내역 삭제"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="rounded-full p-1.5 text-white/80 transition-colors hover:bg-white/10"
              title="닫기"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div
          ref={scrollRef}
          className="chatbot-scrollbar flex-1 space-y-4 overflow-y-auto bg-slate-50 p-5"
        >
          {messages.map((msg, index) => (
            <div key={msg.id} className="flex flex-col gap-2">
              <ChatMessage
                role={msg.role}
                content={msg.content}
                isTyping={isPending && index === messages.length - 1}
              />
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
        </div>

        {/* Input Area */}
        <div className="border-t border-slate-100 bg-white p-4">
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
                    void handleSend();
                    setTimeout(() => {
                      if (textareaRef.current) {
                        textareaRef.current.style.height = 'auto';
                      }
                    }, 0);
                  }
                }
              }}
              placeholder="자유롭게 대화를 시작해 보세요."
              rows={1}
              className="hide-scrollbar w-full resize-none overflow-y-auto bg-transparent px-2 py-3 pr-12 text-[15px] text-slate-800 placeholder-slate-400 transition-all focus:ring-0 focus:outline-none"
              style={{ maxHeight: '68px', minHeight: '44px' }}
            />
            <button
              onClick={() => void handleSend()}
              disabled={!input.trim() || isPending}
              className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-full text-slate-800 transition-all hover:bg-slate-100 disabled:opacity-30"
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
    </div>
  );
};
