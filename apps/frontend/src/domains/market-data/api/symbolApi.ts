import apiClient from '@/lib/apiClient';
import { getAccessToken } from '@/lib/authToken';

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

const SECTOR_HIERARCHY_CACHE_TTL_MS = 1000 * 60 * 60;

type SectorHierarchyFilter = {
  market?: string;
  universes?: string[];
};

type SectorHierarchyCacheEntry = {
  data: SymbolSectorHierarchy[];
  expiresAt: number;
  promise?: Promise<SymbolSectorHierarchy[]>;
};

const sectorHierarchyCache = new Map<string, SectorHierarchyCacheEntry>();

const normalizeUniverseFilter = (universes?: string[]): string[] => {
  if (!universes || universes.length === 0) return [];
  return [...new Set(universes.map((value) => value.trim()).filter(Boolean))].sort();
};

const buildSectorHierarchyCacheKey = (filter?: SectorHierarchyFilter): string => {
  const market = filter?.market?.trim() ?? '';
  const universes = normalizeUniverseFilter(filter?.universes).join(',');
  return `${market}|${universes}`;
};

const cloneSectorHierarchy = (
  rows: SymbolSectorHierarchy[] | undefined,
): SymbolSectorHierarchy[] => {
  if (!rows) return [];
  return rows.map((row) => ({
    sectorMajor: row.sectorMajor,
    count: row.count,
    minors: row.minors.map((minor) => ({
      sectorMinor: minor.sectorMinor,
      count: minor.count,
    })),
  }));
};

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
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams();
    if (filter?.market) {
      params.set('market', filter.market);
    }
    if (filter?.universes && filter.universes.length > 0) {
      params.set('universes', filter.universes.join(','));
    }
    const query = params.toString();
    const token = getAccessToken();
    const response = await fetch(`/api/bff/symbols/sector-hierarchy${query ? `?${query}` : ''}`, {
      method: 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error('Failed to fetch sector hierarchy via BFF');
    }
    const payload = (await response.json()) as ApiResponse<SymbolSectorHierarchy[]>;
    return payload.data ?? [];
  }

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

/** 업종 대분류/소분류 계층 조회 (클라이언트 캐시 포함) */
export const getSectorHierarchyCached = async (
  filter?: SectorHierarchyFilter,
  options?: { forceRefresh?: boolean },
): Promise<SymbolSectorHierarchy[]> => {
  const key = buildSectorHierarchyCacheKey(filter);
  const now = Date.now();
  const cached = sectorHierarchyCache.get(key);

  if (!options?.forceRefresh && cached && cached.expiresAt > now && cached.data.length > 0) {
    return cloneSectorHierarchy(cached.data);
  }

  if (!options?.forceRefresh && cached?.promise) {
    return cloneSectorHierarchy(await cached.promise);
  }

  const requestPromise = getSectorHierarchy(filter)
    .then((data) => {
      const next = cloneSectorHierarchy(data);
      sectorHierarchyCache.set(key, {
        data: next,
        expiresAt: Date.now() + SECTOR_HIERARCHY_CACHE_TTL_MS,
      });
      return next;
    })
    .catch((error) => {
      if (cached?.data && cached.data.length > 0) {
        sectorHierarchyCache.set(key, {
          data: cached.data,
          expiresAt: now + 1000 * 60 * 5,
        });
      } else {
        sectorHierarchyCache.delete(key);
      }
      throw error;
    });

  sectorHierarchyCache.set(key, {
    data: cached?.data ?? [],
    expiresAt: cached?.expiresAt ?? 0,
    promise: requestPromise,
  });

  return cloneSectorHierarchy(await requestPromise);
};

/** 캐시된 업종 계층 데이터 동기 조회 */
export const peekSectorHierarchyCache = (
  filter?: SectorHierarchyFilter,
): SymbolSectorHierarchy[] | null => {
  const key = buildSectorHierarchyCacheKey(filter);
  const cached = sectorHierarchyCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now() || cached.data.length === 0) return null;
  return cloneSectorHierarchy(cached.data);
};

/** 백그라운드 선로딩 */
export const prefetchSectorHierarchy = async (filter?: SectorHierarchyFilter): Promise<void> => {
  try {
    await getSectorHierarchyCached(filter);
  } catch {
    // Prefetch failure should never block the page.
  }
};
