import apiClient from '@/lib/apiClient';

export interface MiniGameRankingResponse {
  id: number;
  nickname: string;
  score: number;
  createdAt: string;
}

interface CreateMiniGameRankingRequest {
  score: number;
}

export const getMiniGameRankings = async (limit = 10): Promise<MiniGameRankingResponse[]> => {
  const response = await apiClient.get<MiniGameRankingResponse[]>('/api/v1/minigame-rankings', {
    params: { limit },
  });
  return response.data;
};

export const createMiniGameRanking = async (
  payload: CreateMiniGameRankingRequest,
): Promise<MiniGameRankingResponse> => {
  const response = await apiClient.post<MiniGameRankingResponse>('/api/v1/minigame-rankings', payload);
  return response.data;
};
