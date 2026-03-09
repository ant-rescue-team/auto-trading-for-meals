import apiClient from '@/lib/apiClient';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

/** Access Token 재발급 */
export const refreshAccessToken = async (): Promise<string> => {
  const response = await apiClient.post<ApiResponse<{ accessToken: string }>>('/api/auth/refresh');
  return response.data.data.accessToken;
};

/** 로그아웃 */
export const logout = async (): Promise<void> => {
  await apiClient.post('/api/auth/logout');
};

/** 카카오 로그인 시작 (백엔드로 리다이렉트) */
export const loginWithKakao = () => {
  window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/oauth2/authorization/kakao`;
};

export const loginWithNaver = () => {
  window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/oauth2/authorization/naver`;
};

export const loginWithGoogle = () => {
  window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/oauth2/authorization/google`;
};
