import apiClient from '@/lib/apiClient';
import { BuyPriorityCatalogJson } from '@/domains/strategy/types';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export const fetchStrategyBuyPriorityCatalog = async (): Promise<BuyPriorityCatalogJson> => {
  const response = await apiClient.get<ApiResponse<BuyPriorityCatalogJson>>(
    '/api/strategies/buy-priority-templates',
  );
  return response.data.data;
};
