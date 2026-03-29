import axios from 'axios';
import { clearAccessToken, getAccessToken, setAccessToken } from './authToken';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

const apiClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const method = error?.config?.method?.toUpperCase?.() || 'UNKNOWN';
    const url = error?.config?.url || 'UNKNOWN_URL';
    const originalRequest = error?.config;
    const isNotificationApiNotFound =
      status === 404 && typeof url === 'string' && /^\/api\/users\/notifications(?:\/|$)/.test(url);

    // 401이고, /api/auth/refresh 요청 자체가 실패한 게 아닌 경우에만 재시도
    if (status === 401 && !originalRequest._retry && url !== '/api/auth/refresh') {
      originalRequest._retry = true;
      try {
        const response = await apiClient.post<{ data: { accessToken: string } }>(
          '/api/auth/refresh',
        );
        const newToken = response.data.data.accessToken;
        setAccessToken(newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } catch {
        // 재발급도 실패하면 로그인 페이지로
        clearAccessToken();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    }

    if (!isNotificationApiNotFound) {
      console.error('[API Error]', status, error?.message, `${method} ${url}`);
    }
    return Promise.reject(error);
  },
);

export default apiClient;
