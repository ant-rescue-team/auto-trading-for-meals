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
