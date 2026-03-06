import axios from "axios";
import { clearAccessToken, getAccessToken } from "./authToken";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

const apiClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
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
  (error) => {
    const status = error?.response?.status;
    const method = error?.config?.method?.toUpperCase?.() || "UNKNOWN";
    const url = error?.config?.url || "UNKNOWN_URL";

    if (status === 401) {
      clearAccessToken();
    }

    console.error("[API Error]", status, error?.message, `${method} ${url}`);
    return Promise.reject(error);
  },
);

export default apiClient;
