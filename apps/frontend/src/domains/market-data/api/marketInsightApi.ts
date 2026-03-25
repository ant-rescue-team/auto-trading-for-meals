import apiClient from '@/lib/apiClient';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface InvestmentIndicatorYear {
  fiscalYear: number;
  isEstimate: boolean;
  eps: number | null;
  bps: number | null;
  cps: number | null;
  sps: number | null;
  per: number | null;
  pbr: number | null;
  psr: number | null;
  evEbitda: number | null;
  dps: number | null;
  dividendYieldPct: number | null;
  payoutRatioPct: number | null;
}

export interface InvestmentIndicatorResponse {
  years: InvestmentIndicatorYear[];
}

export interface FinancialSummaryYear {
  fiscalYear: number;
  revenue: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  operatingMarginPct: number | null;
  roePct: number | null;
  debtRatioPct: number | null;
}

export interface FinancialSummaryResponse {
  years: FinancialSummaryYear[];
}

export interface SupplyDemandPoint {
  tradeDate: string;
  foreignNetQty: number;
  institutionNetQty: number;
  individualNetQty: number;
  foreignNetAmountEok: number | null;
  institutionNetAmountEok: number | null;
  individualNetAmountEok: number | null;
}

export const getInvestmentIndicators = async (
  symbolId: number,
): Promise<InvestmentIndicatorResponse> => {
  const { data } = await apiClient.get<ApiResponse<InvestmentIndicatorResponse>>(
    `/api/market-data/symbols/${symbolId}/investment-indicators`,
  );

  if (!data?.success || !data?.data) {
    return { years: [] };
  }

  return data.data;
};

export const getFinancialSummary = async (
  symbolId: number,
): Promise<FinancialSummaryResponse> => {
  const { data } = await apiClient.get<ApiResponse<FinancialSummaryResponse>>(
    `/api/market-data/symbols/${symbolId}/financials`,
  );

  if (!data?.success || !data?.data) {
    return { years: [] };
  }

  return data.data;
};

export const getSupplyDemand = async (symbolId: number): Promise<SupplyDemandPoint[]> => {
  const { data } = await apiClient.get<ApiResponse<SupplyDemandPoint[]>>(
    `/api/market-data/symbols/${symbolId}/supply-demand`,
  );

  if (!data?.success || !data?.data) {
    return [];
  }

  return data.data;
};
