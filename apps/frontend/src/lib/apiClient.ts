import axios from 'axios';

const BASE_URL = 'http://localhost:8080';

const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터: Authorization 헤더 추가 등 (추후 확장)
apiClient.interceptors.request.use(
  (config) => {
    // TODO: 실제 로그인 구현 시 저장된 토큰 사용으로 교체
    // const token = getAccessToken();
    const token = 'test-token'; // 테스트용 더미 토큰 (백엔드 JwtAuthenticationFilter에서 dummyUserId=1L로 처리)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// 응답 인터셉터: 공통 에러 처리
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('[API Error]', error?.response?.status, error?.message);
    return Promise.reject(error);
  },
);

export default apiClient;
