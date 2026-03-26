'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchStrategyWorkspace } from '@/domains/strategy/api/strategyWorkspaceApi';
import type {
  StrategyDraftJson,
  StrategyLifecycleStatus,
} from '@/domains/strategy/contracts/strategyContract';
import type { StrategyDef } from '../types';
import {
  Swords,
  ShieldCheck,
  Layers,
  Wand2,
  Star,
  BarChart3,
  TrendingUp,
  Landmark,
} from 'lucide-react';
import type { ElementType } from 'react';

const ICON_POOL: ElementType[] = [
  Swords,
  ShieldCheck,
  Layers,
  Wand2,
  Star,
  BarChart3,
  TrendingUp,
  Landmark,
];

const COLOR_POOL = [
  { color: 'text-[#16a34a]', badgeColor: 'bg-[#16a34a]/10 text-[#16a34a] border-[#16a34a]/20' },
  { color: 'text-sky-500', badgeColor: 'bg-sky-500/10 text-sky-600 border-sky-500/20' },
  { color: 'text-amber-500', badgeColor: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  {
    color: 'text-[var(--color-oatmeal-brown)]',
    badgeColor: 'bg-[#7a6e4d]/10 text-[#7a6e4d] border-[#7a6e4d]/20',
  },
  { color: 'text-purple-500', badgeColor: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  { color: 'text-rose-500', badgeColor: 'bg-rose-500/10 text-rose-600 border-rose-500/20' },
  {
    color: 'text-indigo-500',
    badgeColor: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
  },
  { color: 'text-teal-500', badgeColor: 'bg-teal-500/10 text-teal-600 border-teal-500/20' },
];

function mapStatus(s: StrategyLifecycleStatus): 'active' | 'paused' | 'backtest' {
  if (s === 'active') return 'active';
  if (s === 'paused') return 'paused';
  return 'paused';
}

function draftToStrategyDef(draft: StrategyDraftJson, idx: number): StrategyDef {
  const { color, badgeColor } = COLOR_POOL[idx % COLOR_POOL.length];
  return {
    id: String(draft.id ?? draft.clientId),
    name: draft.name || `전략 ${idx + 1}`,
    icon: ICON_POOL[idx % ICON_POOL.length],
    color,
    badgeColor,
    status: mapStatus(draft.status),
    description: draft.description || '',
    isRunning: draft.status === 'active',
    kpis: {
      totalAsset: draft.kpis?.totalAsset || '-',
      dailyReturn: draft.kpis?.dailyReturn || '-',
      dailyReturnPercent: draft.kpis?.dailyReturnPercent || 0,
      totalReturn: draft.kpis?.totalReturn || '-',
      returnPositive: draft.kpis?.returnPositive ?? true,
      mdd: draft.kpis?.mdd || '-',
      winRate: draft.kpis?.winRate || '-',
    },
    config: {
      maxLeverage: draft.config?.maxLeverage || '-',
      rebalancePeriod: draft.config?.rebalancePeriod || '-',
      targetVolatility: draft.config?.targetVolatility || '-',
    },
    equityData: draft.equityData || [],
    holdings: [],
    recentTrades: [],
    logs: [],
    rawDraft: draft,
  };
}

export function useWorkspaceStrategies() {
  return useQuery({
    queryKey: ['workspace-strategies'],
    queryFn: async (): Promise<StrategyDef[]> => {
      const workspace = await fetchStrategyWorkspace();
      if (!workspace?.strategies.length) return [];
      return workspace.strategies.map(draftToStrategyDef);
    },
    staleTime: 0,
    placeholderData: [] as StrategyDef[],
  });
}
