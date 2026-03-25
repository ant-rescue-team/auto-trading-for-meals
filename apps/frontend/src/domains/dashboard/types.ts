export interface EquityPoint {
  date: string;
  value: number;
}

export interface Holding {
  name: string;
  code: string;
  qty: number;
  avgPrice: number;
  currentPrice: number;
  pnl: number;
}

export interface Trade {
  time: string;
  type: 'BUY' | 'SELL';
  stock: string;
  price: number;
  qty: number;
  pnl?: number;
}

export interface LogEntry {
  time: string;
  type: 'INFO' | 'WARN' | 'ERROR';
  msg: string;
}

export interface StrategyKpis {
  totalAsset: string;
  dailyReturn: string;
  dailyReturnPercent: number;
  totalReturn: string;
  returnPositive: boolean;
  mdd: string;
  winRate: string;
}

export interface StrategyConfig {
  maxLeverage: string;
  rebalancePeriod: string;
  targetVolatility: string;
}

export type StrategyStatus = 'active' | 'paused' | 'backtest';

export interface StrategyDef {
  id: string;
  name: string;
  icon: React.ElementType;
  color: string;
  badgeColor: string;
  status: StrategyStatus;
  description: string;
  isRunning: boolean;
  kpis: StrategyKpis;
  config: StrategyConfig;
  equityData: EquityPoint[];
  holdings: Holding[];
  recentTrades: Trade[];
  logs: LogEntry[];
  rawDraft?: import('@/domains/strategy/contracts/strategyContract').StrategyDraftJson; // To access full strategy configuration for sharing
}

export interface ElapsedTime {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

// ── 실행 로그 (터미널 뷰어용) ──────────────────────────────────
export type LogLevel = 'INFO' | 'WARN' | 'ERROR';
export type LogCategory =
  | 'SIGNAL'
  | 'FILTER'
  | 'ORDER'
  | 'EXEC'
  | 'SCAN'
  | 'RISK'
  | 'REBAL'
  | 'MARKET'
  | 'INIT'
  | 'SYS';

export interface TerminalLog {
  time: string;
  level: LogLevel;
  category: LogCategory;
  msg: string;
}
