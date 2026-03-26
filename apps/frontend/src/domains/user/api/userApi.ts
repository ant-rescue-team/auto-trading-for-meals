import apiClient from '@/lib/apiClient';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export interface UserProfile {
  id: number;
  nickname: string | null;
  provider: string;
  lastViewedSymbolId: number | null;
  firstStart: boolean;
}

/** 내 프로필 조회 */
export const getMyProfile = async (): Promise<UserProfile> => {
  const response = await apiClient.get<ApiResponse<UserProfile>>('/api/users/me');
  return response.data.data;
};

/** 닉네임 중복 확인 */
export const checkNickname = async (nickname: string): Promise<boolean> => {
  const response = await apiClient.get<ApiResponse<boolean>>('/api/users/check-nickname', {
    params: { nickname },
  });
  return response.data.data;
};

/** 닉네임 설정 */
export const updateNickname = async (nickname: string): Promise<void> => {
  await apiClient.patch('/api/users/nickname', { nickname });
};

/** 전략/백테스트 첫 시작 튜토리얼 완료 */
export const completeFirstStart = async (): Promise<void> => {
  await apiClient.patch('/api/users/first-start/complete');
};
