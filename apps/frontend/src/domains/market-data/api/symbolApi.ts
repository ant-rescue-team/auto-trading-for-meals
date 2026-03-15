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
  sectorMajor?: string | null;
  sectorMinor?: string | null;
  isKospi200?: boolean;
  isKrx300?: boolean;
}

export interface SymbolSectorMajorStat {
  sectorMajor: string;
  count: number;
}

export interface SymbolSectorMinorStat {
  sectorMinor: string;
  count: number;
}

export interface SymbolSectorHierarchy {
  sectorMajor: string;
  count: number;
  minors: SymbolSectorMinorStat[];
}

export interface SymbolQueryParams {
  keyword?: string;
  market?: string;
  universes?: string[];
  sectorMajor?: string;
  page?: number;
  size?: number;
}

/** 백엔드 페이지네이션 응답 */
export interface PageResponse<T> {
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

/** 종목 조건 검색 API 호출 (키워드/시장/업종 대분류) */
export const querySymbols = async ({
  keyword,
  market,
  universes,
  sectorMajor,
  page = 0,
  size = 10,
}: SymbolQueryParams): Promise<PageResponse<SymbolSearchResult>> => {
  const params: Record<string, string | number> = { page, size };
  const trimmedKeyword = keyword?.trim();

  if (trimmedKeyword) {
    params.q = trimmedKeyword;
  }
  if (market) {
    params.market = market;
  }
  if (universes && universes.length > 0) {
    params.universes = universes.join(',');
  }
  if (sectorMajor) {
    params.sectorMajor = sectorMajor;
  }

  const response = await apiClient.get<ApiResponse<PageResponse<SymbolSearchResult>>>(
    '/api/symbols/search',
    { params },
  );

  return response.data.data;
};

/** 종목 검색 API 호출 */
export const searchSymbols = async (
  keyword: string,
  page: number = 0,
  size: number = 10,
): Promise<PageResponse<SymbolSearchResult>> => {
  return querySymbols({ keyword, page, size });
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

/** 업종 대분류별 종목 수 조회 */
export const getSectorMajorStats = async (filter?: {
  market?: string;
  universes?: string[];
}): Promise<SymbolSectorMajorStat[]> => {
  const params: Record<string, string> = {};
  if (filter?.market) {
    params.market = filter.market;
  }
  if (filter?.universes && filter.universes.length > 0) {
    params.universes = filter.universes.join(',');
  }

  const response = await apiClient.get<ApiResponse<SymbolSectorMajorStat[]>>('/api/symbols/sector-majors', {
    params: Object.keys(params).length > 0 ? params : undefined,
  });
  return response.data.data ?? [];
};

/** 업종 대분류/소분류 계층 조회 */
export const getSectorHierarchy = async (filter?: {
  market?: string;
  universes?: string[];
}): Promise<SymbolSectorHierarchy[]> => {
  const params: Record<string, string> = {};
  if (filter?.market) {
    params.market = filter.market;
  }
  if (filter?.universes && filter.universes.length > 0) {
    params.universes = filter.universes.join(',');
  }

  const response = await apiClient.get<ApiResponse<SymbolSectorHierarchy[]>>('/api/symbols/sector-hierarchy', {
    params: Object.keys(params).length > 0 ? params : undefined,
  });
  return response.data.data ?? [];
};
