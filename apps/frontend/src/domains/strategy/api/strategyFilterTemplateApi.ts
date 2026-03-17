import apiClient from '@/lib/apiClient';
import { FilterCatalogJson } from '@/domains/strategy/types';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export const fetchStrategyFilterCatalog = async (): Promise<FilterCatalogJson> => {
  const response = await apiClient.get<ApiResponse<FilterCatalogJson>>(
    '/api/strategies/filter-templates',
  );
  return response.data.data;
};
