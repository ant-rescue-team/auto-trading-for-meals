import apiClient from '@/lib/apiClient';

/** 백엔드 API 응답 인터페이스 */
export interface WatchlistApiItem {
  id: number;
  symbolId: number;
  symbolCode: string;
  symbolName: string;
  market: string;
  sector: string;
  addedAt: string;
}

/** 백엔드 공통 응답 래퍼 */
interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

/** 관심종목 목록 조회 */
export const fetchWatchlistItems = async (): Promise<WatchlistApiItem[]> => {
  const response = await apiClient.get<ApiResponse<WatchlistApiItem[]>>('/api/watchlists/items');
  return response.data.data;
};

/** 관심종목 추가 */
export const addWatchlistItem = async (symbolId: number): Promise<void> => {
  await apiClient.post('/api/watchlists/items', { symbolId });
};

/** 관심종목 삭제 */
export const removeWatchlistItem = async (symbolId: number): Promise<void> => {
  await apiClient.delete(`/api/watchlists/items/${symbolId}`);
};
