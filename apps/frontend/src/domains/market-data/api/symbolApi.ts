import apiClient from '@/lib/apiClient';

/** 종목 검색 결과 인터페이스 */
export interface SymbolSearchResult {
  id: number;
  code: string;
  name: string;
  market: string;
  type: string;
  sector: string;
  industry: string;
}

/** 백엔드 페이지네이션 응답 */
interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

/** 백엔드 공통 응답 래퍼 */
interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

/** 종목 검색 API 호출 */
export const searchSymbols = async (
  keyword: string,
  page: number = 0,
  size: number = 10,
): Promise<PageResponse<SymbolSearchResult>> => {
  const response = await apiClient.get<ApiResponse<PageResponse<SymbolSearchResult>>>(
    '/api/symbols/search',
    { params: { q: keyword, page, size } },
  );
  return response.data.data;
};

/** 종목 ID로 단건 조회 */
export const getSymbolById = async (symbolId: number): Promise<SymbolSearchResult | null> => {
  try {
    const response = await apiClient.get<ApiResponse<SymbolSearchResult>>(`/api/symbols/${symbolId}`);
    return response.data.data;
  } catch {
    return null;
  }
};
