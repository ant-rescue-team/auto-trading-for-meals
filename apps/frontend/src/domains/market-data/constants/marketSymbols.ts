export const MARKET_INDEX_SYMBOL_IDS = {
  KOSPI: 9000001,
  KOSDAQ: 9000002,
  KOSPI200: 9000003,
} as const;

export type MarketIndexKey = keyof typeof MARKET_INDEX_SYMBOL_IDS;
