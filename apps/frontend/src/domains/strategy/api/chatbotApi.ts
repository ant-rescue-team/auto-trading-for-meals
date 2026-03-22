import apiClient from '@/lib/apiClient';
import { getAccessToken, setAccessToken } from '@/lib/authToken';
import { UniverseMarket } from '../types';

export type ChatPurpose = 'START' | 'TALK';

export interface ChatbotRule {
  section: string;
  id: string;
  parameters?: string[];
  enabled: boolean;
}

export interface RecommendedStrategy {
  name: string;
  description: string;
  scope: {
    universeMarkets: UniverseMarket[];
  };
  buyPriority: {
    primaryCode: string | null;
    primaryDirection: 'DESC' | 'ASC';
    secondaryCode: string | null;
    secondaryDirection: 'DESC' | 'ASC';
  };
  rulesBySection: Record<string, ChatbotRule[]>;
}

export interface ChatbotRequest {
  purpose: ChatPurpose;
  message?: string;
  strategyId?: string;
  strategyContext?: string;
}

export interface ChatbotResponse {
  aiMessage: string;
  recommendedStrategy: RecommendedStrategy | null;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const chatbotApi = {
  sendMessage: async (request: ChatbotRequest): Promise<ApiResponse<ChatbotResponse>> => {
    const response = await apiClient.post<ApiResponse<ChatbotResponse>>('/api/chat', request);
    return response.data;
  },

  sendStreamMessage: async (
    request: ChatbotRequest,
    onMessage: (text: string) => void,
    onStrategy: (strategy: RecommendedStrategy) => void,
    onError: (error: Error) => void,
    onComplete: () => void,
    _isRetry: boolean = false,
  ): Promise<void> => {
    try {
      const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const token = getAccessToken();

      const response = await fetch(`${BASE_URL}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify(request),
      });

      if (response.status === 401 && !_isRetry) {
        try {
          // Attempt to refresh the token using apiClient directly
          const refreshRes = await apiClient.post<{ data: { accessToken: string } }>(
            '/api/auth/refresh',
          );
          const newToken = refreshRes.data?.data?.accessToken;
          if (newToken) {
            setAccessToken(newToken);
          }
          // Retry the stream call ONCE (it will re-read the new token from getAccessToken)
          return chatbotApi.sendStreamMessage(
            request,
            onMessage,
            onStrategy,
            onError,
            onComplete,
            true,
          );
        } catch (refreshErr) {
          console.error('Failed to refresh token during stream:', refreshErr);
          throw new Error('Authentication expired and could not be refreshed.');
        }
      }

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('Failed to start stream reader');
      }

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (value) {
          buffer += decoder.decode(value, { stream: true });
        }

        let match = buffer.match(/\r?\n\r?\n/);
        while (match && match.index !== undefined) {
          const boundary = match.index;
          const boundaryLen = match[0].length;

          const chunk = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + boundaryLen);

          const lines = chunk.split(/\r?\n/);
          let eventType = 'message';
          let eventData = '';

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.substring(6).trim();
            } else if (line.startsWith('data:')) {
              eventData += line.substring(5).trim() + '\n';
            }
          }

          eventData = eventData.trim().replace(/\\n/g, '\n');

          if (eventType === 'message' && eventData) {
            onMessage(eventData);
          } else if (eventType === 'strategy' && eventData) {
            try {
              const strategyObj = JSON.parse(eventData);
              onStrategy(strategyObj);
            } catch (e) {
              console.error('Failed to parse strategy', e);
            }
          } else if (eventType === 'error' && eventData) {
            onError(new Error(eventData));
          }

          match = buffer.match(/\r?\n\r?\n/);
        }

        if (done) {
          break;
        }
      }
      onComplete();
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Unknown streaming error'));
    }
  },
};
