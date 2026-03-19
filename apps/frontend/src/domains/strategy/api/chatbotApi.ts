import apiClient from '@/lib/apiClient';
import { UniverseMarket } from '../types';

export type ChatPurpose = 'START' | 'TALK';

export interface ChatbotRule {
  section: string;
  expression: string;
  enabled: boolean;
}

export interface RecommendedStrategy {
  name: string;
  description: string;
  scope: {
    universeMarkets: UniverseMarket[];
    sectorScope: {
      majors: string[];
      minors: { sectorMajor: string; sectorMinor: string }[];
    };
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
};
