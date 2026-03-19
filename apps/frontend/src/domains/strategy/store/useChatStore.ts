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
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  setIsOpen: (isOpen: boolean) => void;
  setIsPending: (isPending: boolean) => void;
  setLastStrategyId: (id: string | null) => void;
  clearMessages: () => void;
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
              ...message,
              id: Math.random().toString(36).substring(7),
              timestamp: Date.now(),
            },
          ],
        })),

      setIsOpen: (isOpen) => set({ isOpen }),
      setIsPending: (isPending) => set({ isPending }),
      setLastStrategyId: (lastStrategyId) => set({ lastStrategyId }),
      clearMessages: () => set({ messages: [] }),
    }),
    {
      name: 'atm-chat-storage', // 영구 저장을 위한 키
      partialize: (state) => ({ messages: state.messages, lastStrategyId: state.lastStrategyId }),
    },
  ),
);
