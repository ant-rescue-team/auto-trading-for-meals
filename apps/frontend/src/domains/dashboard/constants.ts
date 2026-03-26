import { Info, AlertTriangle, XCircle } from 'lucide-react';
import { StrategyStatus } from './types';

export const PROFIT = '#16a34a';
export const LOSS = '#dc2626';

// 한국 주식 시장 컬러 표준 (상승 빨강, 하락 파랑)
export const UP_COLOR = '#dc2626';
export const DOWN_COLOR = '#2563eb';

export const STATUS_CONFIG: Record<StrategyStatus, { label: string; className: string }> = {
  active: { label: '운용 중', className: 'bg-[#16a34a]/10 text-[#16a34a] border-[#16a34a]/20' },
  paused: { label: '일시정지', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  backtest: { label: '백테스트', className: 'bg-sky-500/10 text-sky-600 border-sky-500/20' },
};

export const LOG_CONFIG = {
  INFO: { icon: Info, className: 'bg-[#7a6e4d]/10 text-[#7a6e4d] border-[#7a6e4d]/20' },
  WARN: { icon: AlertTriangle, className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  ERROR: { icon: XCircle, className: 'bg-[#dc2626]/10 text-[#dc2626] border-[#dc2626]/20' },
};

export const CHART_TIMEFRAMES = ['1D', '1W', '1M', 'All'] as const;
export type ChartTimeframe = (typeof CHART_TIMEFRAMES)[number];

export function formatKRW(value: number) {
  return new Intl.NumberFormat('ko-KR').format(value);
}
