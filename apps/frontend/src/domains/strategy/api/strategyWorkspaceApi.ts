import apiClient from '@/lib/apiClient';
import { StrategyWorkspaceJson } from '@/domains/strategy/contracts/strategyContract';

interface ApiResponse<T> {
  data: T;
  message?: string;
  status?: string;
}

export const fetchStrategyWorkspace = async (): Promise<StrategyWorkspaceJson | null> => {
  const response = await apiClient.get<ApiResponse<StrategyWorkspaceJson | null>>('/api/strategies/workspace');
  return response.data.data ?? null;
};

export const saveStrategyWorkspace = async (
  workspace: StrategyWorkspaceJson,
): Promise<StrategyWorkspaceJson> => {
  const response = await apiClient.put<ApiResponse<StrategyWorkspaceJson>>(
    '/api/strategies/workspace',
    workspace,
  );
  return response.data.data;
};

export const deleteStrategy = async (strategyId: number): Promise<void> => {
  await apiClient.delete<ApiResponse<null>>(`/api/strategies/${strategyId}`);
};
