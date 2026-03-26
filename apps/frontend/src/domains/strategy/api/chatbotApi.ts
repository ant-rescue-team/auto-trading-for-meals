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

const shouldTraceChatbot =
  process.env.NEXT_PUBLIC_CHATBOT_DEBUG === 'true' || process.env.NODE_ENV !== 'production';

const nowMs = (): number => {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
};

const elapsedMs = (start: number): number => Math.round(nowMs() - start);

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
    isRetry: boolean = false,
    signal?: AbortSignal,
  ): Promise<void> => {
    const traceId = `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const requestStartedAt = nowMs();
    const requestBody = JSON.stringify(request);
    const contextSize = request.strategyContext?.length ?? 0;
    let firstChunkAt: number | null = null;
    let firstMessageEventAt: number | null = null;
    let eventCount = 0;
    let messageEventCount = 0;
    let streamedChars = 0;

    if (shouldTraceChatbot) {
      console.info(`[ChatbotTrace:${traceId}] request:start`, {
        purpose: request.purpose,
        strategyId: request.strategyId ?? 'NONE',
        messageLength: request.message?.length ?? 0,
        strategyContextLength: contextSize,
        payloadBytes: requestBody.length,
        isRetry,
      });
    }

    try {
      const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
      const token = getAccessToken();

      const response = await fetch(`${BASE_URL}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Chat-Trace-Id': traceId,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: requestBody,
        signal,
      });

      if (shouldTraceChatbot) {
        console.info(`[ChatbotTrace:${traceId}] response:headers`, {
          status: response.status,
          ok: response.ok,
          elapsedMs: elapsedMs(requestStartedAt),
          contentType: response.headers.get('content-type'),
        });
      }

      if (response.status === 401 && !isRetry) {
        try {
          const refreshRes = await apiClient.post<{ data: { accessToken: string } }>(
            '/api/auth/refresh',
          );
          const newToken = refreshRes.data?.data?.accessToken;
          if (newToken) {
            setAccessToken(newToken);
          }
          return chatbotApi.sendStreamMessage(
            request,
            onMessage,
            onStrategy,
            onError,
            onComplete,
            true,
            signal,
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
          if (firstChunkAt == null) {
            firstChunkAt = nowMs();
            if (shouldTraceChatbot) {
              console.info(`[ChatbotTrace:${traceId}] stream:first-byte`, {
                elapsedMs: elapsedMs(requestStartedAt),
                chunkBytes: value.byteLength,
              });
            }
          }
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
              eventData +=
                (line.startsWith('data: ') ? line.substring(6) : line.substring(5)) + '\n';
            }
          }

          eventData = eventData.trim().replace(/\\n/g, '\n');
          eventCount += 1;

          if (eventType === 'message' && eventData) {
            messageEventCount += 1;
            streamedChars += eventData.length;
            if (firstMessageEventAt == null) {
              firstMessageEventAt = nowMs();
              if (shouldTraceChatbot) {
                console.info(`[ChatbotTrace:${traceId}] stream:first-message`, {
                  elapsedMs: elapsedMs(requestStartedAt),
                  messageChars: eventData.length,
                });
              }
            }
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
      if (shouldTraceChatbot) {
        console.info(`[ChatbotTrace:${traceId}] request:complete`, {
          elapsedMs: elapsedMs(requestStartedAt),
          firstByteMs: firstChunkAt ? Math.round(firstChunkAt - requestStartedAt) : null,
          firstMessageMs: firstMessageEventAt
            ? Math.round(firstMessageEventAt - requestStartedAt)
            : null,
          eventCount,
          messageEventCount,
          streamedChars,
        });
      }
      onComplete();
    } catch (error) {
      if (shouldTraceChatbot) {
        console.error(`[ChatbotTrace:${traceId}] request:error`, {
          elapsedMs: elapsedMs(requestStartedAt),
          error,
        });
      }
      onError(error instanceof Error ? error : new Error('Unknown streaming error'));
    }
  },
};
