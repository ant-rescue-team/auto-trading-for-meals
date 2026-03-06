import { create } from 'zustand';

import {
  fetchWatchlistItems,
  addWatchlistItem,
  removeWatchlistItem,
  WatchlistItemResponse,
  WatchlistApiItem,
} from '@/domains/market-data/watchlist/api/watchlistApi';
import MOCK_PRICE_DATA from '@/domains/market-data/watchlist/mock/mockPriceData.json';

/** 가격 Mock 데이터 타입 */
interface MockPriceInfo {
  sector: string;
  price: number;
  changeRate: number;
}

const mockPriceMap = MOCK_PRICE_DATA as Record<string, MockPriceInfo>;

/** API 응답에 가격 mock 데이터를 매핑 */
const enrichWithPriceData = (apiItems: WatchlistApiItem[]): WatchlistItemResponse[] => {
  return apiItems.map((item) => {
    const priceInfo = mockPriceMap[item.symbolCode];
    return {
      ...item,
      sector: priceInfo?.sector ?? '-',
      price: priceInfo?.price ?? 0,
      changeRate: priceInfo?.changeRate ?? 0,
    };
  });
};

interface WatchlistState {
  watchlistItemList: WatchlistItemResponse[];
  isLoading: boolean;
  error: string | null;
  fetchItems: () => Promise<void>;
  addItem: (symbolId: number) => Promise<void>;
  removeItem: (symbolId: number) => Promise<void>;
}

/**
 * 관심종목 상태 관리
 * - 종목 목록: 백엔드 API에서 조회
 * - 가격/등락률/섹터: mock 데이터에서 보충 (나중에 시세 API 연동 시 교체)
 */
const useWatchlist = create<WatchlistState>((set, get) => ({
  watchlistItemList: [],
  isLoading: false,
  error: null,

  /** 관심종목 목록 조회 (백엔드 API + 가격 mock 데이터 매핑) */
  fetchItems: async () => {
    set({ isLoading: true, error: null });
    try {
      const apiItems = await fetchWatchlistItems();
      const enrichedItems = enrichWithPriceData(apiItems);
      set({ watchlistItemList: enrichedItems, isLoading: false });
    } catch (error) {
      console.error('[useWatchlist] 관심종목 조회 실패:', error);
      set({ error: '관심종목을 불러올 수 없습니다.', isLoading: false });
    }
  },

  /** 관심종목 추가 */
  addItem: async (symbolId: number) => {
    try {
      await addWatchlistItem(symbolId);
      await get().fetchItems(); // 추가 후 목록 새로고침
    } catch (error) {
      console.error('[useWatchlist] 관심종목 추가 실패:', error);
      set({ error: '관심종목 추가에 실패했습니다.' });
    }
  },

  /** 관심종목 삭제 (Optimistic UI) */
  removeItem: async (symbolId: number) => {
    const previousItemList = get().watchlistItemList;

    // Optimistic: 즉시 UI에서 제거
    set({
      watchlistItemList: previousItemList.filter((item) => item.symbolId !== symbolId),
    });

    try {
      await removeWatchlistItem(symbolId);
    } catch (error) {
      console.error('[useWatchlist] 관심종목 삭제 실패:', error);
      // 실패 시 롤백
      set({
        watchlistItemList: previousItemList,
        error: '관심종목 삭제에 실패했습니다.',
      });
    }
  },
}));

export default useWatchlist;
