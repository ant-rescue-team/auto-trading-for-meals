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

export interface MiniGameScoreSaveResponse {
  newRecord: boolean;
  previousBestScore: number | null;
  bestScore: number;
}

export const getMiniGameRankings = async (limit = 10): Promise<MiniGameRankingResponse[]> => {
  const response = await apiClient.get<MiniGameRankingResponse[]>('/api/v1/minigame-rankings', {
    params: { limit },
    timeout: 5000,
  });
  return response.data;
};

export const createMiniGameRanking = async (
  payload: CreateMiniGameRankingRequest,
): Promise<MiniGameScoreSaveResponse> => {
  const response = await apiClient.post<MiniGameScoreSaveResponse>('/api/v1/minigame-rankings', payload, {
    timeout: 5000,
  });
  return response.data;
};
