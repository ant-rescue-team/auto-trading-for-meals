import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { RecommendedStrategy } from '../api/chatbotApi';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  recommendedStrategy?: RecommendedStrategy;
}

interface ChatState {
  messages: ChatMessage[];
  isOpen: boolean;
  isPending: boolean;
  lastStrategyId: string | null;

  // Actions
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'> & { id?: string }) => void;
  setIsOpen: (isOpen: boolean) => void;
  setIsPending: (isPending: boolean) => void;
  setLastStrategyId: (id: string | null) => void;
  clearMessages: () => void;
  updateStreamingMessage: (
    id: string,
    newContent: string,
    isAppend?: boolean,
    strategy?: RecommendedStrategy,
  ) => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      isOpen: false,
      isPending: false,
      lastStrategyId: null,

      addMessage: (message) =>
        set((state) => ({
          messages: [
            ...state.messages,
            {
              id: message.id || Math.random().toString(36).substring(7),
              timestamp: Date.now(),
              ...message,
            },
          ],
        })),

      setIsOpen: (isOpen) => set({ isOpen }),
      setIsPending: (isPending) => set({ isPending }),
      setLastStrategyId: (lastStrategyId) => set({ lastStrategyId }),
      clearMessages: () => set({ messages: [] }),
      updateStreamingMessage: (id, newContent, isAppend = true, strategy) =>
        set((state) => ({
          messages: state.messages.map((msg) => {
            if (msg.id === id) {
              const updatedContent = isAppend ? msg.content + newContent : newContent;
              return {
                ...msg,
                content: updatedContent,
                recommendedStrategy: strategy ?? msg.recommendedStrategy,
              };
            }
            return msg;
          }),
        })),
    }),
    {
      name: 'atm-chat-storage', // 영구 저장을 위한 키
      partialize: (state) => ({ messages: state.messages, lastStrategyId: state.lastStrategyId }),
    },
  ),
);
