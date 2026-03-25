import apiClient from '@/lib/apiClient';

export type LeaderboardPeriodType = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ALL_TIME';
export type LeaderboardSortBy = 'RETURN_RATE' | 'WIN_RATE' | 'MDD';
export type LeaderboardTradingMode = 'PAPER' | 'LIVE';

export interface LeaderboardItemResponse {
  userId: number;
  nickname: string;
  portfolioId: number;
  tradingMode: LeaderboardTradingMode;
  currentRank: number;
  prevRank: number;
  rankChange: number | null;
  returnRate: number;
  mdd: number;
  winRate: number;
}

export interface LeaderboardPageResponse {
  content: LeaderboardItemResponse[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  numberOfElements: number;
  empty: boolean;
}

export interface LeaderboardDisclosureResponse {
  paperPublic: boolean;
  livePublic: boolean;
}

export interface LeaderboardStatsResponse {
  tradingMode: LeaderboardTradingMode;
  participantsCount: number;
  disclosureRate: number;
  asOfDate: string | null;
}

interface GetLeaderboardParams {
  periodType: LeaderboardPeriodType;
  sortBy: LeaderboardSortBy;
  tradingMode: LeaderboardTradingMode;
  page?: number;
  size?: number;
}

export const getLeaderboard = async ({
  periodType,
  sortBy,
  tradingMode,
  page = 0,
  size = 100,
}: GetLeaderboardParams): Promise<LeaderboardPageResponse> => {
  const response = await apiClient.get<LeaderboardPageResponse>('/api/v1/leaderboards', {
    params: { periodType, sortBy, tradingMode, page, size },
  });
  return response.data;
};

export const getLeaderboardDisclosure = async (): Promise<LeaderboardDisclosureResponse> => {
  const response = await apiClient.get<LeaderboardDisclosureResponse>('/api/v1/leaderboards/disclosure');
  return response.data;
};

export const updateLeaderboardDisclosure = async (
  tradingMode: LeaderboardTradingMode,
  isPublic: boolean,
): Promise<LeaderboardDisclosureResponse> => {
  const response = await apiClient.patch<LeaderboardDisclosureResponse>('/api/v1/leaderboards/disclosure', {
    tradingMode,
    isPublic,
  });
  return response.data;
};

export const getLeaderboardStats = async (
  tradingMode: LeaderboardTradingMode,
): Promise<LeaderboardStatsResponse> => {
  const response = await apiClient.get<LeaderboardStatsResponse>('/api/v1/leaderboards/stats', {
    params: { tradingMode },
  });
  return response.data;
};
