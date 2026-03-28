'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { type ModeConnectionState, useBrokerStore } from '@/domains/broker/store/brokerStore';
import InvestmentModeSelector from '@/domains/broker/components/InvestmentModeSelector';
import PaperTradingForm from '@/domains/broker/components/PaperTradingForm';
import LiveTradingForm from '@/domains/broker/components/LiveTradingForm';
import IntegrationGuideModal from '@/domains/broker/components/IntegrationGuideModal';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { getBrokerHoldings, type BrokerHolding } from '@/domains/broker/api/brokerApi';
import { useAuthStore } from '@/domains/auth/store/authStore';
import { querySymbols } from '@/domains/market-data/api/symbolApi';
import { useRealtimePrice } from '@/domains/market-data/hooks/useRealtimePrice';
import { fetchStrategyWorkspace } from '@/domains/strategy/api/strategyWorkspaceApi';
import { fetchLatestStrategyBacktestSummaries } from '@/domains/strategy/api/strategyBacktestApi';
import { fetchStrategyBuyPriorityCatalog } from '@/domains/strategy/api/strategyBuyPriorityApi';
import {
  type BatchBacktestParams,
  type RebalanceCycle,
  type StrategyDraftJson,
} from '@/domains/strategy/contracts/strategyContract';
import {
  startTrading,
  pauseTrading,
  resumeTrading,
  stopTrading,
  getTradingActivity,
  getActiveSessions,
  getTradingAuditLogs,
  retryTradingOrderNow,
  executeScheduledTradingOrderNow,
  executeScheduledTradingOrdersNowBatch,
  type TradingOrderActivity,
  type TradingAuditLog,
  type StopType,
  type TradingSession,
} from '@/domains/trading/api/tradingApi';
import {
  Wifi,
  WifiOff,
  Shield,
  ShieldAlert,
  Clock,
  Zap,
  Play,
  Pause,
  Square,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  CircleDot,
  ChevronDown,
  TrendingUp,
  Activity,
  FileText,
  History,
  ArrowUpRight,
  ArrowDownRight,
  Radio,
  Ban,
  Loader2,
} from 'lucide-react';

type SessionStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'STOPPED';

type StrategyTrust = {
  id: string;
  name: string;
  lastBacktestDate: string;
  cagr: number | null;
  mdd: number | null;
  winRate: number | null;
  paramSummary: string;
  slippageAssumption: string;
  feeAssumption: string;
  rebalanceCycle: RebalanceCycle | null;
  keyHighlights: string[];
};

type AuditEntry = {
  id: string;
  timeLabel: string;
  timeMs: number;
  user: string;
  action: string;
  detail: string;
};

// ── 유틸 ──────────────────────────────────────────────────────
const fmt = (n: number) => n.toLocaleString('ko-KR');
const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
const fmtKpiPct = (n: number | null, opts?: { negative?: boolean }) => {
  if (n == null || !Number.isFinite(n)) {
    return '-';
  }
  const abs = Math.abs(n).toFixed(2);
  if (opts?.negative) {
    return `-${abs}%`;
  }
  return `${n.toFixed(2)}%`;
};
const fmtBacktestDate = (value: string | null) => {
  if (!value) {
    return '-';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mi = String(parsed.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
};

type PositionRow = {
  symbol: string;
  name: string;
  qty: number;
  avgPrice: number;
  currentPrice: number;
  pnl: number;
  pnlRate: number;
  weight: number;
  sector?: string;
};

type OrderRow = {
  id: string;
  orderId: number;
  time: string;
  symbol: string;
  symbolId?: number;
  name: string;
  side: 'BUY' | 'SELL';
  qty: number;
  filledQty: number;
  price: number | null;
  status: '주문예정' | '주문요청' | '접수' | '부분체결' | '체결완료' | '취소' | '거부';
  reason?: string;
  canRetry: boolean;
  canExecuteNow: boolean;
};

const toPositionRowsFromHoldings = (holdings: BrokerHolding[]): PositionRow[] => {
  const totalValue = holdings.reduce((sum, holding) => sum + holding.evaluationAmount, 0);
  return holdings
    .map((holding) => {
      const pnlAmount = Math.round(
        (holding.currentPrice - holding.avgBuyPrice) * holding.holdingQty,
      );
      const weight = totalValue > 0 ? (holding.evaluationAmount / totalValue) * 100 : 0;
      return {
        symbol: holding.symbolCode,
        name: holding.symbolName,
        qty: holding.holdingQty,
        avgPrice: holding.avgBuyPrice,
        currentPrice: holding.currentPrice,
        pnl: pnlAmount,
        pnlRate: holding.pnlRate,
        weight,
      };
    })
    .sort((a, b) => b.weight - a.weight);
};

const formatTime = (value: string | null | undefined) => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleTimeString('ko-KR', { hour12: false });
};

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('ko-KR', { hour12: false });
};

const toMs = (value: string | null | undefined) => {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
};

const toNumber = (value: number | string | boolean | null | undefined) => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const toRatio = (value: number | null) => {
  if (value == null || !Number.isFinite(value)) return null;
  return value > 1 ? value / 100 : value;
};

const BROKER_REBALANCE_LABELS: Record<string, string> = {
  WEEKLY: '1주',
  BIWEEKLY: '2주',
  SEMI_MONTHLY: '2주',
  MONTHLY: '1개월',
  EVERY_2_MONTHS: '2개월',
  BIMONTHLY: '2개월',
  QUARTERLY: '3개월',
  '1주': '1주',
  '2주': '2주',
  '1개월': '1개월',
};

const BROKER_UNIVERSE_MARKET_LABELS: Record<string, string> = {
  KOSPI: '코스피',
  KOSDAQ: '코스닥',
  KOSPI200: '코스피200',
};
const BALANCE_REFRESH_COOLDOWN_MS = 5000;

const formatUniverseMarketSummary = (markets: string[] | null | undefined): string => {
  if (!Array.isArray(markets) || markets.length === 0) {
    return '미선택';
  }

  return markets.map((market) => BROKER_UNIVERSE_MARKET_LABELS[market] ?? market).join(', ');
};

const normalizeRebalanceCycle = (value: string | null | undefined): RebalanceCycle | null => {
  const normalized = value?.trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  switch (normalized) {
    case 'WEEKLY':
    case '1주':
      return 'WEEKLY';
    case 'BIWEEKLY':
    case 'SEMI_MONTHLY':
    case '2주':
      return 'BIWEEKLY';
    case 'MONTHLY':
    case '1개월':
      return 'MONTHLY';
    case 'EVERY_2_MONTHS':
    case 'BIMONTHLY':
    case '2개월':
      return 'EVERY_2_MONTHS';
    case 'QUARTERLY':
    case '3개월':
      return 'QUARTERLY';
    default:
      return null;
  }
};

const extractRebalanceCycleFromText = (value: string | null | undefined): RebalanceCycle | null => {
  if (!value) {
    return null;
  }
  const match = value.match(
    /(WEEKLY|BIWEEKLY|SEMI_MONTHLY|MONTHLY|EVERY_2_MONTHS|BIMONTHLY|QUARTERLY|1주|2주|1개월|2개월|3개월)/i,
  );
  return normalizeRebalanceCycle(match?.[1]);
};

const addDays = (base: Date, days: number) => {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
};

const addMonths = (base: Date, months: number) => {
  const next = new Date(base);
  next.setMonth(next.getMonth() + months);
  return next;
};

const addByRebalanceCycle = (base: Date, cycle: RebalanceCycle): Date => {
  switch (cycle) {
    case 'WEEKLY':
      return addDays(base, 7);
    case 'BIWEEKLY':
    case 'SEMI_MONTHLY':
      return addDays(base, 14);
    case 'MONTHLY':
      return addMonths(base, 1);
    case 'EVERY_2_MONTHS':
    case 'BIMONTHLY':
      return addMonths(base, 2);
    case 'QUARTERLY':
      return addMonths(base, 3);
    default:
      return addDays(base, 7);
  }
};

const normalizeToOpenDayNine = (base: Date): Date => {
  const next = new Date(base);
  next.setHours(9, 0, 0, 0);
  while (next.getDay() === 0 || next.getDay() === 6) {
    next.setDate(next.getDate() + 1);
  }
  return next;
};

const buildStrategyHighlights = (
  draft: StrategyDraftJson,
  defaults: BatchBacktestParams | null | undefined,
) => {
  const findRuleNumeric = (
    section: keyof StrategyDraftJson['rulesBySection'],
    templateCode: string,
    paramOrder = 1,
  ) => {
    const rule = draft.rulesBySection?.[section]?.find(
      (item) => item.enabled && item.templateCode === templateCode,
    );
    if (!rule) return null;
    const sorted = [...rule.params].sort((a, b) => a.order - b.order);
    const target = sorted.find((param) => param.order === paramOrder) ?? sorted[0];
    return toNumber(target?.value);
  };

  const highlights: string[] = [];
  const rebalanceRaw = defaults?.rebalanceCycle?.trim();
  const rebalanceLabel = rebalanceRaw
    ? (BROKER_REBALANCE_LABELS[rebalanceRaw] ?? rebalanceRaw)
    : null;
  if (rebalanceLabel) {
    highlights.push(`리밸런싱 ${rebalanceLabel}`);
  }

  const maxHoldings = toNumber(defaults?.maxHoldings ?? null);
  if (maxHoldings != null && maxHoldings > 0) {
    highlights.push(`최대 보유 ${Math.floor(maxHoldings)}종목`);
  }

  const maxWeight = toRatio(findRuleNumeric('sizing', 'execution-max-weight', 1));
  if (maxWeight != null) {
    highlights.push(`종목당 최대 ${(maxWeight * 100).toFixed(1)}%`);
  }

  const riskPerTrade = toRatio(findRuleNumeric('sizing', 'execution-risk-per-trade', 1));
  if (riskPerTrade != null) {
    highlights.push(`1회 리스크 ${(riskPerTrade * 100).toFixed(1)}%`);
  }

  const maxDailyBuys = findRuleNumeric('sizing', 'execution-max-daily-buys', 1);
  if (maxDailyBuys != null && maxDailyBuys > 0) {
    highlights.push(`일일 신규 ${Math.floor(maxDailyBuys)}건`);
  }

  const atrMultiplier = findRuleNumeric('exit', 'exit-atr-stop', 1);
  const atrPeriod = findRuleNumeric('exit', 'exit-atr-stop', 2);
  if (atrMultiplier != null && atrPeriod != null) {
    highlights.push(`ATR 손절 ${atrMultiplier}x (${Math.floor(atrPeriod)}일)`);
  }

  return highlights.slice(0, 4);
};

const formatDuration = (ms: number) => {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSeconds % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
};

const parseRealtimeNumber = (value: string | null | undefined) => {
  if (!value) return null;
  const parsed = Number(value.replaceAll(',', '').trim());
  return Number.isFinite(parsed) ? parsed : null;
};

function OrderRealtimeQuoteCells({ symbolCode }: { symbolCode: string }) {
  const { data } = useRealtimePrice(symbolCode);
  const currentPrice = parseRealtimeNumber(data?.currentPrice);
  const changeRate = parseRealtimeNumber(data?.changeRate);
  const sign = data?.changeSign ?? '';
  const isPositive = sign === '1' || sign === '2' || (sign === '' && (changeRate ?? 0) > 0);
  const isNegative = sign === '4' || sign === '5' || (sign === '' && (changeRate ?? 0) < 0);
  const changePrefix = isPositive ? '+' : isNegative ? '-' : '';
  const changeClass = isPositive
    ? 'text-[var(--color-positive)]'
    : isNegative
      ? 'text-[var(--color-negative)]'
      : 'text-zinc-500';

  return (
    <>
      <td className="px-3 py-2 text-right font-mono text-zinc-700">
        {currentPrice != null ? fmt(Math.round(currentPrice)) : '-'}
      </td>
      <td className={`px-3 py-2 text-right font-mono ${changeClass}`}>
        {changeRate != null ? `${changePrefix}${Math.abs(changeRate).toFixed(2)}%` : '-'}
      </td>
    </>
  );
}

const isFutureScheduledBatchOrder = (order: TradingOrderActivity) => {
  if (order.status !== 'PENDING' || order.dispatchMode !== 'BATCH_OPEN' || !order.scheduledAt) {
    return false;
  }
  const scheduledAtMs = new Date(order.scheduledAt).getTime();
  return Number.isFinite(scheduledAtMs) && scheduledAtMs > Date.now();
};

const isExecuteNowOpeningBuyOrder = (order: TradingOrderActivity) =>
  order.orderType === 'OPENING_BUY' && isFutureScheduledBatchOrder(order);

const mapOrderStatusToLabel = (order: TradingOrderActivity): OrderRow['status'] => {
  if (isFutureScheduledBatchOrder(order)) return '주문예정';
  if (order.status === 'FILLED') return '체결완료';
  if (order.status === 'CANCELED') return '취소';
  if (order.status === 'FAILED') return '거부';
  if (order.filledQuantity > 0 && order.filledQuantity < order.quantity) return '부분체결';
  if (order.status === 'SENT' || order.status === 'QUEUED') return '접수';
  return '주문요청';
};

const ORDER_TYPE_REASON_LABELS: Record<string, string> = {
  OPENING_BUY: '초기 매수',
  REBALANCE_BUY: '리밸런싱 매수',
  REBALANCE_SELL: '리밸런싱 매도',
  STOP_LOSS: '손절 주문',
  FORCE_LIQUIDATION: '강제 청산',
  MANUAL: '수동 주문',
};

const buildOrderReason = (order: TradingOrderActivity) => {
  if (order.status === 'FAILED') {
    return order.failReason ?? '주문 실패';
  }
  if (order.status === 'PENDING' && order.retryCount > 0 && order.nextRetryAt) {
    return `재시도 대기 (${order.retryCount}/${order.maxRetry}) ${formatTime(order.nextRetryAt)}`;
  }
  if (order.filledQuantity > 0 && order.filledQuantity < order.quantity) {
    return `부분체결 (${order.filledQuantity}/${order.quantity})`;
  }
  if (isFutureScheduledBatchOrder(order)) {
    const typeReason = ORDER_TYPE_REASON_LABELS[order.orderType];
    return typeReason ? `${typeReason}(익일 시가 예정)` : '익일 시가 예정 주문';
  }
  const typeReason = ORDER_TYPE_REASON_LABELS[order.orderType];
  if (typeReason) {
    return typeReason;
  }
  return undefined;
};

const toOrderRows = (orders: TradingOrderActivity[]): OrderRow[] =>
  orders.map((order) => {
    const effectiveTime =
      order.filledAt ?? order.failedAt ?? order.sentAt ?? order.queuedAt ?? order.requestedAt;
    const canRetry = order.status === 'FAILED' && order.retryCount <= order.maxRetry;
    const canExecuteNow = isExecuteNowOpeningBuyOrder(order);

    return {
      id: `ORD-${order.orderId}`,
      orderId: order.orderId,
      time: formatTime(effectiveTime),
      symbol: order.symbolCode,
      symbolId: order.symbolId ?? undefined,
      name: order.symbolName,
      side: order.side,
      qty: order.quantity,
      filledQty: order.filledQuantity,
      price: order.avgFillPrice,
      status: mapOrderStatusToLabel(order),
      reason: buildOrderReason(order),
      canRetry,
      canExecuteNow,
    };
  });

// ── 상단 고정 바 ───────────────────────────────────────────────
// ── 상단 고정 바 ───────────────────────────────────────────────
function TopStatusBar({
  isConnected,
  onKillSwitch,
  // 실행 제어 props
  status,
  hasStrategy,
  canApplyStrategy,
  isSubmitting,
  onStart,
  onPause,
  onResume,
  onStop,
}: {
  isConnected: boolean;
  onKillSwitch?: () => void;
  status: SessionStatus;
  hasStrategy: boolean;
  canApplyStrategy: boolean;
  isSubmitting: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}) {
  const isApplyMode = status === 'RUNNING' || status === 'PAUSED';
  const startLabel = isApplyMode ? '전략 적용' : '시작';
  const startDisabled = !hasStrategy || isSubmitting || (isApplyMode && !canApplyStrategy);

  return (
    <div className="relative z-50 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
      <div className="flex items-center gap-6">
        <InvestmentModeSelector variant="compact" />

        {/* 가로형 실행 제어 버튼 (상단바 통합) */}
        {isConnected && (
          <div className="flex items-center gap-2 border-l border-zinc-200 pl-6">
            <button
              type="button"
              onClick={onStart}
              disabled={startDisabled}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play size={12} /> {startLabel}
            </button>
            <button
              type="button"
              onClick={onPause}
              disabled={status !== 'RUNNING' || isSubmitting}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Pause size={12} /> 일시정지
            </button>
            <button
              type="button"
              onClick={onResume}
              disabled={status !== 'PAUSED' || isSubmitting}
              className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw size={12} /> 재개
            </button>
            <button
              type="button"
              onClick={onStop}
              disabled={status === 'IDLE' || status === 'STOPPED' || isSubmitting}
              className="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Square size={12} /> 중지
            </button>
          </div>
        )}
      </div>

      {isConnected && onKillSwitch && (
        <button
          type="button"
          onClick={onKillSwitch}
          className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 active:scale-95"
        >
          <Zap size={14} />
          킬스위치
        </button>
      )}
    </div>
  );
}

// ── 사이드바 상세 상태 패널 ──────────────────────────────────────────
function ConnectionStatusCard({
  isConnected,
  connection,
}: {
  isConnected: boolean;
  connection: ModeConnectionState;
}) {
  const tokenLabel =
    connection.tokenStatus === '발급됨'
      ? connection.tokenExpiresAt
        ? `${connection.tokenExpiresAt}`
        : '발급됨'
      : connection.tokenStatus;

  const statusItems = isConnected
    ? [
        {
          label: '계좌',
          value: connection.accountNumber ?? '-',
          tone: 'ok' as const,
          icon: <Shield size={12} />,
        },
        { label: 'API 연동', value: '정상', tone: 'ok' as const, icon: <Wifi size={12} /> },
        {
          label: '토큰',
          value: tokenLabel,
          tone: connection.tokenStatus === '발급됨' ? ('ok' as const) : ('warn' as const),
          icon: <Clock size={12} />,
        },
        {
          label: '장 상태',
          value: connection.marketStatus,
          tone: connection.marketOpen ? ('ok' as const) : ('warn' as const),
          icon: <Activity size={12} />,
        },
      ]
    : [{ label: 'API 연동', value: '미연결', tone: 'bad' as const, icon: <WifiOff size={12} /> }];

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
        연동 상태 상세
      </div>
      <div className="space-y-3">
        {statusItems.map((p) => (
          <div key={p.label} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-zinc-500">
              <span
                className={
                  p.tone === 'ok'
                    ? 'text-emerald-500'
                    : p.tone === 'warn'
                      ? 'text-amber-500'
                      : 'text-rose-500'
                }
              >
                {p.icon}
              </span>
              <span className="text-[11px] font-medium">{p.label}</span>
            </div>
            <span
              className={`max-w-[150px] truncate text-right text-[11px] font-bold ${
                p.tone === 'ok'
                  ? 'text-zinc-800'
                  : p.tone === 'warn'
                    ? 'text-amber-700'
                    : 'text-rose-600'
              }`}
            >
              {p.value}
            </span>
          </div>
        ))}
      </div>
      {isConnected && (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600">
            <CheckCircle2 size={12} />
            실시간 마켓 데이터 수신 중
          </div>
        </div>
      )}
    </div>
  );
}

function SidebarAccordionSection({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className="space-y-2">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-zinc-300"
      >
        <div className="min-w-0">
          <div className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
            {title}
          </div>
          <div className="mt-0.5 truncate text-[11px] font-medium text-zinc-600">{summary}</div>
        </div>
        <ChevronDown
          size={14}
          className={`ml-2 flex-shrink-0 text-zinc-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {isOpen ? children : null}
    </section>
  );
}

// ── 전략 선택 + 신뢰정보 ────────────────────────────────────────
function StrategySelector({
  strategies,
  selected,
  onSelect,
}: {
  strategies: StrategyTrust[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const current = strategies.find((s) => s.id === selected);
  const editHref = '/strategy';
  const hasStrategies = strategies.length > 0;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="text-xs font-bold tracking-wider text-zinc-400 uppercase">전략 선택</div>
        <Link
          href={editHref}
          className="rounded-md border border-zinc-300 px-2.5 py-1 text-[10px] font-semibold text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-800"
        >
          전략 수정
        </Link>
      </div>
      <select
        value={hasStrategies ? selected : ''}
        onChange={(e) => onSelect(e.target.value)}
        disabled={!hasStrategies}
        className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-semibold text-zinc-800 outline-none focus:border-[var(--color-oatmeal-brown)]"
      >
        {hasStrategies ? (
          strategies.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))
        ) : (
          <option value="">전략 없음</option>
        )}
      </select>

      {!hasStrategies && (
        <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-500">
          전략 데이터를 불러오지 못했거나 생성된 전략이 없습니다.
        </div>
      )}

      {current && (
        <div className="mt-3 space-y-2">
          <div className="text-[10px] text-zinc-400">최근 백테스트: {current.lastBacktestDate}</div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-zinc-50 p-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-400">
                <span>CAGR</span>
                <InfoTooltip
                  size={12}
                  content={
                    <div className="font-sans">
                      <strong>CAGR</strong>
                      <br />
                      연복리수익률입니다. 백테스트 기간의 누적 수익률을 연간 기준으로 환산한
                      값입니다.
                    </div>
                  }
                />
              </div>
              <div className="text-sm font-bold text-emerald-700">{fmtKpiPct(current.cagr)}</div>
            </div>
            <div className="rounded-lg bg-zinc-50 p-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-400">
                <span>MDD</span>
                <InfoTooltip
                  size={12}
                  content={
                    <div className="font-sans">
                      <strong>MDD</strong>
                      <br />
                      최대 낙폭입니다. 고점 대비 최저 하락률을 의미하며 낮을수록 변동 리스크가
                      작습니다.
                    </div>
                  }
                />
              </div>
              <div className="text-sm font-bold text-rose-600">
                {fmtKpiPct(current.mdd, { negative: true })}
              </div>
            </div>
            <div className="rounded-lg bg-zinc-50 p-2 text-center">
              <div className="text-[10px] text-zinc-400">승률</div>
              <div className="text-sm font-bold text-zinc-800">{fmtKpiPct(current.winRate)}</div>
            </div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
            <span className="font-medium text-zinc-400">파라미터: </span>
            {current.paramSummary}
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
            <span className="font-medium text-zinc-400">핵심 전략: </span>
            {current.keyHighlights.length > 0 ? current.keyHighlights.join(' · ') : '-'}
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-600">
            <span className="font-medium text-zinc-400">체결 가정: </span>
            슬리피지 {current.slippageAssumption} · 수수료 {current.feeAssumption}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Pre-flight 체크리스트 ────────────────────────────────────────
function PreflightChecklist({
  isConnected,
  strategyName,
  orderableCash,
  marketOpen,
  marketStatus,
  onRefreshCash,
  isRefreshingCash,
  refreshCooldownMs,
}: {
  isConnected: boolean;
  strategyName: string | null;
  orderableCash: string | null;
  marketOpen: boolean;
  marketStatus: string;
  onRefreshCash: () => void;
  isRefreshingCash: boolean;
  refreshCooldownMs: number;
}) {
  const cashNumber = Number(String(orderableCash ?? '').replaceAll(',', ''));
  const hasCashValue = Number.isFinite(cashNumber) && cashNumber >= 0;
  const normalizedMarketStatus = marketStatus?.trim() || (marketOpen ? '개장 중' : '휴장');
  const cooldownSeconds = Math.ceil(refreshCooldownMs / 1000);
  const refreshButtonDisabled = isRefreshingCash || refreshCooldownMs > 0;
  const checklist = [
    {
      id: 'api',
      label: 'API 연결',
      passed: isConnected,
      detail: isConnected ? '한국투자증권 연동 정상' : '연동이 필요합니다',
    },
    {
      id: 'strategy',
      label: '전략 선택',
      passed: Boolean(strategyName),
      detail: strategyName ?? '선택된 전략 없음',
    },
    {
      id: 'cash',
      label: '주문 가능 현금',
      passed: hasCashValue,
      detail: hasCashValue ? `${fmt(Math.floor(cashNumber))}원` : '조회 실패',
    },
    {
      id: 'market',
      label: '시장 개장 여부',
      passed: marketOpen,
      detail: `현재 ${normalizedMarketStatus}`,
    },
  ];
  const passedCount = checklist.filter((item) => item.passed).length;
  const allPassed = passedCount === checklist.length;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-bold tracking-wider text-zinc-400 uppercase">
          Pre-flight 체크
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefreshCash}
            disabled={refreshButtonDisabled}
            className="rounded-md border border-zinc-300 px-2 py-0.5 text-[10px] font-bold text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRefreshingCash
              ? '조회중...'
              : refreshCooldownMs > 0
                ? `${cooldownSeconds}s`
                : '현금 새로고침'}
          </button>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${allPassed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}
          >
            {passedCount}/{checklist.length}
          </span>
        </div>
      </div>
      <div className="space-y-1.5">
        {checklist.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px]">
            {item.passed ? (
              <CheckCircle2 size={14} className="flex-shrink-0 text-emerald-500" />
            ) : (
              <XCircle size={14} className="flex-shrink-0 text-rose-500" />
            )}
            <span className="font-semibold text-zinc-700">{item.label}</span>
            <span className="ml-auto text-zinc-400">{item.detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IntradayFeedbackPanel({
  sessionStatus,
  marketOpen,
  marketStatus,
  untilCloseLabel,
  nextDayOrderCount,
  rebalanceCycleLabel,
  feeAssumption,
  slippageAssumption,
}: {
  sessionStatus: SessionStatus;
  marketOpen: boolean;
  marketStatus: string;
  untilCloseLabel: string;
  nextDayOrderCount: number;
  rebalanceCycleLabel: string;
  feeAssumption: string;
  slippageAssumption: string;
}) {
  const isRunning = sessionStatus === 'RUNNING' || sessionStatus === 'PAUSED';
  const stageLabel = !isRunning
    ? '세션 대기'
    : marketOpen
      ? '장중 모니터링'
      : nextDayOrderCount > 0
        ? '익일 주문 대기'
        : '계산 대기';

  const buyPolicy = marketOpen
    ? '오늘 신규매수는 하지 않고, 마감 확정 후 익일 시가 주문안을 준비합니다.'
    : '마감 데이터 기준으로 계산 후 익일 시가 주문을 준비합니다.';

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 text-xs font-bold tracking-wider text-zinc-400 uppercase">
        장중 실행 안내
      </div>
      <div className="space-y-2 text-[11px]">
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <div className="mb-1 text-zinc-400">현재 단계</div>
          <div className="font-semibold text-zinc-800">{stageLabel}</div>
          <div className="mt-1 text-zinc-600">{buyPolicy}</div>
        </div>
        <div className="rounded-lg bg-sky-50 px-3 py-2 text-zinc-700">
          <div className="mb-1 text-zinc-500">익일 주문 계산 방식</div>
          <div>
            기준가 = 전일 종가 × (1 + 갭버퍼 1.0% + 수수료 {feeAssumption} + 슬리피지{' '}
            {slippageAssumption})
          </div>
          <div>종목별 예산 = 주문가능현금 ÷ 선정종목수</div>
          <div>주문수량 = floor(종목별 예산 ÷ 기준가)</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-zinc-50 px-3 py-2">
            <div className="text-zinc-400">장 상태</div>
            <div className="font-semibold text-zinc-800">{marketStatus}</div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2">
            <div className="text-zinc-400">장마감까지</div>
            <div className="font-mono font-semibold text-zinc-800">
              {marketOpen ? untilCloseLabel : '-'}
            </div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2">
            <div className="text-zinc-400">익일 주문 예정</div>
            <div className="font-semibold text-zinc-800">{nextDayOrderCount}건</div>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2">
            <div className="text-zinc-400">리밸런스 주기</div>
            <div className="font-semibold text-zinc-800">{rebalanceCycleLabel}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 실행 제어 버튼 ──────────────────────────────────────────────
function ExecutionControls({
  status,
  hasStrategy,
  canApplyStrategy,
  isSubmitting,
  errorMessage,
  onStart,
  onPause,
  onResume,
  onStop,
}: {
  status: SessionStatus;
  hasStrategy: boolean;
  canApplyStrategy: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: (mode: StopType) => void;
}) {
  const [showStopMenu, setShowStopMenu] = useState(false);
  const isApplyMode = status === 'RUNNING' || status === 'PAUSED';
  const startLabel = isApplyMode ? '전략 적용' : '시작';
  const startDisabled = !hasStrategy || isSubmitting || (isApplyMode && !canApplyStrategy);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 text-xs font-bold tracking-wider text-zinc-400 uppercase">실행 제어</div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onStart}
          disabled={startDisabled}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play size={13} /> {startLabel}
        </button>
        <button
          type="button"
          onClick={onPause}
          disabled={status !== 'RUNNING' || isSubmitting}
          className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Pause size={13} /> 일시정지
        </button>
        <button
          type="button"
          onClick={onResume}
          disabled={status !== 'PAUSED' || isSubmitting}
          className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={13} /> 재개
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStopMenu(!showStopMenu)}
            disabled={status === 'IDLE' || status === 'STOPPED' || isSubmitting}
            className="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Square size={13} /> 중지 <ChevronDown size={11} />
          </button>
          {showStopMenu && (
            <div className="absolute top-full right-0 z-20 mt-1 w-44 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  onStop('MARKET');
                  setShowStopMenu(false);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                🔴 시장가 즉시 청산
              </button>
              <button
                type="button"
                onClick={() => {
                  onStop('KEEP');
                  setShowStopMenu(false);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                🟡 보유 유지 중지
              </button>
            </div>
          )}
        </div>
      </div>
      {errorMessage && (
        <div className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
          {errorMessage}
        </div>
      )}
    </div>
  );
}

// ── 세션 상태 ───────────────────────────────────────────────────
function SessionStatusPanel({
  status,
  startedAt,
  lastRebalanceAt,
  nextRebalanceAt,
  lastError,
}: {
  status: SessionStatus;
  startedAt: string | null;
  lastRebalanceAt: string | null;
  nextRebalanceAt: string | null;
  lastError: string | null;
}) {
  const statusConfig: Record<
    SessionStatus,
    { label: string; color: string; icon: React.ReactNode }
  > = {
    IDLE: { label: '대기', color: 'bg-zinc-100 text-zinc-600', icon: <CircleDot size={14} /> },
    RUNNING: {
      label: '운용 중',
      color: 'bg-emerald-100 text-emerald-700',
      icon: <Radio size={14} className="animate-pulse" />,
    },
    PAUSED: { label: '일시정지', color: 'bg-amber-100 text-amber-700', icon: <Pause size={14} /> },
    STOPPED: { label: '중지됨', color: 'bg-zinc-200 text-zinc-600', icon: <Ban size={14} /> },
  };
  const cfg = statusConfig[status];

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-bold tracking-wider text-zinc-400 uppercase">세션 상태</div>
        <span
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${cfg.color}`}
        >
          {cfg.icon} {cfg.label}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <div className="text-zinc-400">시작 시각</div>
          <div className="font-semibold text-zinc-800">{formatDateTime(startedAt)}</div>
        </div>
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <div className="text-zinc-400">마지막 리밸런스</div>
          <div className="font-semibold text-zinc-800">{formatDateTime(lastRebalanceAt)}</div>
        </div>
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <div className="text-zinc-400">다음 리밸런스 예정</div>
          <div className="font-semibold text-zinc-800">{formatDateTime(nextRebalanceAt)}</div>
        </div>
        <div className="rounded-lg bg-zinc-50 px-3 py-2">
          <div className="text-zinc-400">최근 오류</div>
          <div
            className={`truncate font-semibold ${lastError ? 'text-rose-600' : 'text-zinc-800'}`}
          >
            {lastError ?? '-'}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 포지션 패널 ──────────────────────────────────────────────────
function PositionsPanel({
  positions,
  isLoading,
  errorMessage,
  onMoveToMarketData,
}: {
  positions: PositionRow[];
  isLoading: boolean;
  errorMessage: string | null;
  onMoveToMarketData: (position: PositionRow) => Promise<void>;
}) {
  const totalValue = positions.reduce(
    (sum, position) => sum + position.currentPrice * position.qty,
    0,
  );
  const totalPnl = positions.reduce((sum, position) => sum + position.pnl, 0);

  const sectorMap = new Map<string, number>();
  positions.forEach((position) => {
    if (!position.sector) {
      return;
    }
    sectorMap.set(position.sector, (sectorMap.get(position.sector) ?? 0) + position.weight);
  });

  return (
    <div className="rounded-xl border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <TrendingUp size={14} className="text-zinc-400" />
          <span className="text-xs font-bold tracking-wider text-zinc-500 uppercase">포지션</span>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="text-zinc-400">
            평가금액 <span className="font-bold text-zinc-800">{fmt(totalValue)}원</span>
          </span>
          <span
            className={`font-bold ${totalPnl >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'}`}
          >
            {totalPnl >= 0 ? '+' : ''}
            {fmt(totalPnl)}원
          </span>
        </div>
      </div>

      {errorMessage && (
        <div className="mx-5 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
          {errorMessage}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-zinc-100 bg-zinc-50/60 text-zinc-400">
              <th className="px-4 py-2 text-left font-medium">종목</th>
              <th className="px-3 py-2 text-right font-medium">수량</th>
              <th className="px-3 py-2 text-right font-medium">평균단가</th>
              <th className="px-3 py-2 text-right font-medium">현재가</th>
              <th className="px-3 py-2 text-right font-medium">손익</th>
              <th className="px-3 py-2 text-right font-medium">수익률</th>
              <th className="px-4 py-2 text-right font-medium">비중</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    보유 종목 불러오는 중...
                  </span>
                </td>
              </tr>
            )}
            {!isLoading && positions.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">
                  보유 중인 종목이 없습니다.
                </td>
              </tr>
            )}
            {!isLoading &&
              positions.map((pos) => (
                <tr
                  key={pos.symbol}
                  className="border-b border-zinc-50 transition hover:bg-zinc-50/50"
                >
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        void onMoveToMarketData(pos);
                      }}
                      className="cursor-pointer font-semibold text-zinc-800 underline-offset-2 transition hover:text-[var(--color-oatmeal-brown)] hover:underline"
                      title="시장데이터로 이동"
                    >
                      {pos.name}
                    </button>
                    <div className="text-[10px] text-zinc-400">
                      {pos.symbol}
                      {pos.sector ? ` · ${pos.sector}` : ''}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium text-zinc-700">
                    {fmt(pos.qty)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-zinc-600">
                    {fmt(Math.floor(pos.avgPrice))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium text-zinc-800">
                    {fmt(pos.currentPrice)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold ${pos.pnl >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'}`}
                  >
                    {pos.pnl >= 0 ? '+' : ''}
                    {fmt(pos.pnl)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold ${pos.pnlRate >= 0 ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'}`}
                  >
                    {fmtPct(pos.pnlRate)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full bg-[var(--color-oatmeal-brown)]"
                          style={{ width: `${Math.max(0, Math.min(100, pos.weight))}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-zinc-600">
                        {pos.weight.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {sectorMap.size > 0 && (
        <div className="border-t border-zinc-100 px-5 py-3">
          <div className="mb-2 text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
            섹터 비중
          </div>
          <div className="flex flex-wrap gap-2">
            {[...sectorMap.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([sector, weight]) => (
                <div
                  key={sector}
                  className="flex items-center gap-1.5 rounded-full border border-zinc-200 px-2.5 py-1 text-[10px]"
                >
                  <span className="font-medium text-zinc-500">{sector}</span>
                  <span className={`font-bold ${weight > 30 ? 'text-rose-600' : 'text-zinc-700'}`}>
                    {weight.toFixed(1)}%
                  </span>
                  {weight > 30 && <AlertTriangle size={10} className="text-rose-500" />}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── 주문/체결 패널 ───────────────────────────────────────────────
function OrdersPanel({
  orders,
  sessionStatus,
  isLoading,
  errorMessage,
  onRetry,
  retryingOrderId,
  onExecuteNow,
  executingNowOrderId,
  onExecuteNowAll,
  executeNowEligibleCount,
  isExecuteNowAllSubmitting,
  onMoveToMarketData,
}: {
  orders: OrderRow[];
  sessionStatus: SessionStatus;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: (orderId: number) => void;
  retryingOrderId: number | null;
  onExecuteNow: (orderId: number) => void;
  executingNowOrderId: number | null;
  onExecuteNowAll: () => void;
  executeNowEligibleCount: number;
  isExecuteNowAllSubmitting: boolean;
  onMoveToMarketData: (order: OrderRow) => Promise<void>;
}) {
  const isPaused = sessionStatus === 'PAUSED';
  const statusStyle: Record<string, string> = {
    주문예정: 'bg-violet-100 text-violet-700',
    주문요청: 'bg-zinc-100 text-zinc-600',
    접수: 'bg-sky-100 text-sky-700',
    일시정지: 'bg-amber-100 text-amber-700',
    부분체결: 'bg-amber-100 text-amber-700',
    체결완료: 'bg-emerald-100 text-emerald-700',
    취소: 'bg-zinc-200 text-zinc-500',
    거부: 'bg-rose-100 text-rose-700',
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <FileText size={14} className="text-zinc-400" />
          <span className="text-xs font-bold tracking-wider text-zinc-500 uppercase">
            주문 / 체결
          </span>
        </div>
        {executeNowEligibleCount > 0 && (
          <button
            type="button"
            onClick={onExecuteNowAll}
            disabled={isExecuteNowAllSubmitting || isPaused}
            className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPaused
              ? '일시정지 중'
              : isExecuteNowAllSubmitting
                ? '일괄 요청중'
                : `주문예정 전체 시장가 매수 (${executeNowEligibleCount})`}
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1120px] table-fixed text-[11px]">
          <colgroup>
            <col className="w-[96px]" />
            <col className="w-[130px]" />
            <col className="w-[68px]" />
            <col className="w-[68px]" />
            <col className="w-[68px]" />
            <col className="w-[88px]" />
            <col className="w-[84px]" />
            <col className="w-[84px]" />
            <col className="w-[84px]" />
            <col className="w-[350px]" />
          </colgroup>
          <thead>
            <tr className="border-b border-zinc-100 bg-zinc-50/60 text-zinc-400">
              <th className="px-4 py-2 text-left font-medium">시각</th>
              <th className="px-3 py-2 text-left font-medium">종목</th>
              <th className="px-3 py-2 text-center font-medium">매매</th>
              <th className="px-3 py-2 text-right font-medium">수량</th>
              <th className="px-3 py-2 text-right font-medium">체결</th>
              <th className="px-3 py-2 text-right font-medium">가격</th>
              <th className="px-3 py-2 text-right font-medium">현재가</th>
              <th className="px-3 py-2 text-right font-medium">전일대비</th>
              <th className="px-3 py-2 text-center font-medium">상태</th>
              <th className="px-4 py-2 text-left font-medium">사유</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-zinc-500">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    주문/체결 불러오는 중...
                  </span>
                </td>
              </tr>
            )}
            {!isLoading && errorMessage && (
              <tr>
                <td colSpan={10} className="px-4 py-4 text-center text-rose-600">
                  {errorMessage}
                </td>
              </tr>
            )}
            {!isLoading && !errorMessage && orders.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-zinc-400">
                  주문/체결 내역이 없습니다.
                </td>
              </tr>
            )}
            {!isLoading &&
              !errorMessage &&
              orders.map((order) => (
                <tr
                  key={order.id}
                  className="border-b border-zinc-50 transition hover:bg-zinc-50/50"
                >
                  {(() => {
                    const shouldShowPausedStatus =
                      isPaused &&
                      (order.status === '주문예정' ||
                        order.status === '주문요청' ||
                        order.status === '접수');
                    const displayStatus = shouldShowPausedStatus ? '일시정지' : order.status;
                    const displayReason = shouldShowPausedStatus
                      ? '세션 일시정지 (재개 시 주문 진행)'
                      : (order.reason ?? '-');
                    return (
                      <>
                        <td className="px-4 py-2 font-mono text-zinc-500">{order.time}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => {
                              void onMoveToMarketData(order);
                            }}
                            className="font-semibold text-zinc-800 underline-offset-2 transition hover:text-[var(--color-oatmeal-brown)] hover:underline"
                            title="시장데이터로 이동"
                          >
                            {order.name}
                          </button>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-flex items-center gap-0.5 font-bold ${order.side === 'BUY' ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'}`}
                          >
                            {order.side === 'BUY' ? (
                              <ArrowUpRight size={11} />
                            ) : (
                              <ArrowDownRight size={11} />
                            )}
                            {order.side === 'BUY' ? '매수' : '매도'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right text-zinc-700">{order.qty}</td>
                        <td className="px-3 py-2 text-right font-medium text-zinc-800">
                          {order.filledQty}
                        </td>
                        <td className="px-3 py-2 text-right text-zinc-600">
                          {order.price != null ? fmt(order.price) : '-'}
                        </td>
                        {order.status === '주문예정' ? (
                          <OrderRealtimeQuoteCells symbolCode={order.symbol} />
                        ) : (
                          <>
                            <td className="px-3 py-2 text-right font-mono text-zinc-400">-</td>
                            <td className="px-3 py-2 text-right font-mono text-zinc-400">-</td>
                          </>
                        )}
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${statusStyle[displayStatus] ?? ''}`}
                          >
                            {displayStatus}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-zinc-500">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="min-w-0 flex-1 truncate" title={displayReason}>
                              {displayReason}
                            </span>
                            {order.canRetry && (
                              <button
                                type="button"
                                onClick={() => onRetry(order.orderId)}
                                disabled={retryingOrderId === order.orderId}
                                className="shrink-0 rounded border border-zinc-300 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {retryingOrderId === order.orderId ? '재시도중' : '재시도'}
                              </button>
                            )}
                            {order.canExecuteNow && !isPaused && (
                              <button
                                type="button"
                                onClick={() => onExecuteNow(order.orderId)}
                                disabled={executingNowOrderId === order.orderId}
                                className="shrink-0 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {executingNowOrderId === order.orderId
                                  ? '요청중'
                                  : '지금 시장가 매수'}
                              </button>
                            )}
                          </div>
                        </td>
                      </>
                    );
                  })()}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── 이벤트/감사 로그 ───────────────────────────────────────────────
function AuditTrailPanel({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white">
      <div className="flex items-center gap-2 border-b border-zinc-100 px-5 py-3">
        <History size={14} className="text-zinc-400" />
        <span className="text-xs font-bold tracking-wider text-zinc-500 uppercase">
          이벤트 / 감사 로그
        </span>
      </div>
      <div className="max-h-[200px] overflow-y-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-zinc-100 bg-zinc-50/60 text-zinc-400">
              <th className="px-4 py-2 text-left font-medium">시각</th>
              <th className="px-3 py-2 text-left font-medium">사용자</th>
              <th className="px-3 py-2 text-left font-medium">작업</th>
              <th className="px-4 py-2 text-left font-medium">상세</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-zinc-400">
                  감사 로그가 없습니다.
                </td>
              </tr>
            )}
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b border-zinc-50 last:border-b-0">
                <td className="px-4 py-2 font-mono whitespace-nowrap text-zinc-500">
                  {entry.timeLabel}
                </td>
                <td className="px-3 py-2 text-zinc-600">{entry.user}</td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      entry.action === '킬스위치'
                        ? 'bg-rose-100 text-rose-700'
                        : entry.action.includes('시작')
                          ? 'bg-emerald-100 text-emerald-700'
                          : entry.action.includes('중지')
                            ? 'bg-zinc-200 text-zinc-600'
                            : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {entry.action}
                  </span>
                </td>
                <td className="px-4 py-2 text-zinc-600">{entry.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── 액션 확인 모달 ───────────────────────────────────────────
type ActionModalType = 'START' | 'PAUSE' | 'RESUME' | 'STOP';

function ActionConfirmModal({
  type,
  onConfirm,
  onCancel,
}: {
  type: ActionModalType;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const config = {
    START: {
      title: '전략 실행',
      message: '전략을 실행하시겠습니까?',
      detail: '자동매매가 시작됩니다.',
      confirmLabel: '실행 시작',
      color: 'bg-emerald-600 hover:bg-emerald-700',
      icon: <Play size={22} className="text-emerald-600" />,
      bg: 'bg-emerald-50 text-emerald-700',
    },
    PAUSE: {
      title: '전략 일시정지',
      message: '전략을 일시정지 하시겠습니까?',
      detail: '모든 자동매매가 일시정지 됩니다.',
      confirmLabel: '일시정지 실행',
      color: 'bg-amber-500 hover:bg-amber-600',
      icon: <Pause size={22} className="text-amber-600" />,
      bg: 'bg-amber-50 text-amber-700',
    },
    RESUME: {
      title: '전략 재개',
      message: '전략을 재게하시겠습니까?',
      detail: '모든 자동매매가 재개됩니다.',
      confirmLabel: '재개 실행',
      color: 'bg-sky-600 hover:bg-sky-700',
      icon: <RotateCcw size={22} className="text-sky-600" />,
      bg: 'bg-sky-50 text-sky-700',
    },
    STOP: {
      title: '전략 중지',
      message: '전략을 중지하시겠습니까?',
      detail:
        '더 이상 매수하지 않으며 매도 로직만 실행됩니다. 모든 종목을 매도하면 로직이 종료됩니다.',
      confirmLabel: '중지 실행',
      color: 'bg-zinc-700 hover:bg-zinc-800',
      icon: <Square size={22} className="text-zinc-600" />,
      bg: 'bg-zinc-50 text-zinc-700',
    },
  }[type];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="animate-in fade-in zoom-in-95 w-full max-w-[400px] rounded-2xl bg-white p-6 shadow-2xl duration-200">
        <div className="mb-4 flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-full ${config.bg.split(' ')[0]}`}
          >
            {config.icon}
          </div>
          <div>
            <div className="text-base font-bold text-zinc-900">{config.title}</div>
            <div className="text-xs text-zinc-500">{config.message}</div>
          </div>
        </div>
        <div className={`mb-4 rounded-lg px-4 py-3 text-xs font-medium ${config.bg}`}>
          {config.detail}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-bold text-white transition-colors ${config.color}`}
          >
            {config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── 킬스위치 확인 모달 ───────────────────────────────────────────
function KillSwitchModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="animate-in fade-in zoom-in-95 w-full max-w-[400px] rounded-2xl bg-white p-6 shadow-2xl duration-200">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100">
            <ShieldAlert size={22} className="text-rose-600" />
          </div>
          <div>
            <div className="text-base font-bold text-zinc-900">긴급 킬스위치</div>
            <div className="text-xs text-zinc-500">모든 포지션을 시장가로 즉시 청산합니다</div>
          </div>
        </div>
        <div className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          ⚠️ 이 작업은 되돌릴 수 없습니다. 현재 보유 중인 모든 종목이 시장가로 매도됩니다. 장외
          시간에는 즉시 체결되지 않을 수 있습니다.
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-700"
          >
            전체 청산 실행
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ── 메인 페이지 ──────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════

export default function BrokerPage() {
  const router = useRouter();
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const initConnections = useBrokerStore((s) => s.initConnections);
  const fetchBrokerStatus = useBrokerStore((s) => s.fetchStatus);
  const paperConnection = useBrokerStore((s) => s.paperConnection);
  const liveConnection = useBrokerStore((s) => s.liveConnection);
  const authUser = useAuthStore((state) => state.user);
  const [isInitializing, setIsInitializing] = useState(true);

  // 세션 상태
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('IDLE');
  const [activeSession, setActiveSession] = useState<TradingSession | null>(null);
  const [strategies, setStrategies] = useState<StrategyTrust[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState('');
  const [showKillSwitch, setShowKillSwitch] = useState(false);
  const [holdings, setHoldings] = useState<BrokerHolding[]>([]);
  const [holdingsLoading, setHoldingsLoading] = useState(false);
  const [holdingsError, setHoldingsError] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderActivities, setOrderActivities] = useState<TradingOrderActivity[]>([]);
  const [auditLogs, setAuditLogs] = useState<TradingAuditLog[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [retryingOrderId, setRetryingOrderId] = useState<number | null>(null);
  const [executingNowOrderId, setExecutingNowOrderId] = useState<number | null>(null);
  const [executeNowAllSubmitting, setExecuteNowAllSubmitting] = useState(false);
  const [controlSubmitting, setControlSubmitting] = useState(false);
  const [controlError, setControlError] = useState<string | null>(null);
  const [activeConfirmModal, setActiveConfirmModal] = useState<ActionModalType | null>(null);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isBalanceRefreshing, setIsBalanceRefreshing] = useState(false);
  const [nextBalanceRefreshAt, setNextBalanceRefreshAt] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [symbolIdByCode, setSymbolIdByCode] = useState<Record<string, number>>({});
  const didSyncSelectedStrategyFromActiveSessionRef = useRef(false);

  const currentConnection = investmentMode === 'paper' ? paperConnection : liveConnection;
  const isCurrentModeConnected = currentConnection.connectionStatus === 'connected';
  const currentTradingMode = investmentMode === 'paper' ? 'PAPER' : 'LIVE';
  const balanceRefreshCooldownMs = Math.max(0, nextBalanceRefreshAt - nowMs);

  const applySessionState = (session: TradingSession | null) => {
    setActiveSession(session);
    if (!session) {
      setSessionStatus('IDLE');
      return;
    }
    if (session.status === 'RUNNING' || session.status === 'PAUSED') {
      setSessionStatus(session.status);
      return;
    }
    setSessionStatus('STOPPED');
  };

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let mounted = true;
    const initialize = async () => {
      try {
        await initConnections();
      } finally {
        if (mounted) setIsInitializing(false);
      }
    };
    void initialize();
    return () => {
      mounted = false;
    };
  }, [initConnections]);

  useEffect(() => {
    let mounted = true;
    const loadWorkspaceStrategies = async () => {
      try {
        const [workspace, buyPriorityCatalog] = await Promise.all([
          fetchStrategyWorkspace(),
          fetchStrategyBuyPriorityCatalog().catch(() => null),
        ]);
        const drafts = workspace?.strategies ?? [];
        const backtestDefaults = workspace?.backtestDefaults ?? null;
        const workspaceRebalanceCycle = normalizeRebalanceCycle(backtestDefaults?.rebalanceCycle);
        if (!mounted || drafts.length === 0) {
          return;
        }

        const strategyIds = drafts
          .map((draft) => draft.id)
          .filter((id): id is number => typeof id === 'number');
        const latestBacktests = await fetchLatestStrategyBacktestSummaries(strategyIds);
        const latestByStrategyId = new Map(latestBacktests.map((item) => [item.strategyId, item]));
        const priorityLabelByCode = new Map(
          (buyPriorityCatalog?.templates ?? []).map((item) => [item.id, item.summaryName]),
        );
        const slippageAssumption = workspace?.backtestDefaults?.slippage?.trim() || '-';
        const feeAssumption = workspace?.backtestDefaults?.fee?.trim() || '-';

        const mapped: StrategyTrust[] = drafts.map((draft, index) => {
          const latest =
            typeof draft.id === 'number' ? latestByStrategyId.get(draft.id) : undefined;
          const enabledRules = Object.values(draft.rulesBySection ?? {}).reduce(
            (acc, sectionRules) => acc + sectionRules.filter((rule) => rule.enabled).length,
            0,
          );
          const rebalanceCycle =
            workspaceRebalanceCycle ?? extractRebalanceCycleFromText(draft.description);
          const scopeLabel =
            draft.scope.targetMode === 'symbols'
              ? '종목 지정'
              : `유니버스(${formatUniverseMarketSummary(draft.scope.universeMarkets)})`;
          const priorityCode = draft.buyPriority.primaryCode;
          const priorityLabel = priorityCode
            ? (priorityLabelByCode.get(priorityCode) ?? priorityCode)
            : '기본 우선순위';

          return {
            id: String(draft.id ?? draft.clientId),
            name: draft.name || `전략 ${index + 1}`,
            lastBacktestDate: fmtBacktestDate(latest?.finishedAt ?? null),
            cagr: latest?.cagr ?? null,
            mdd: latest?.mdd ?? null,
            winRate: latest?.winRate ?? null,
            paramSummary: `${scopeLabel} · 규칙 ${enabledRules}개 · ${priorityLabel}`,
            slippageAssumption,
            feeAssumption,
            rebalanceCycle,
            keyHighlights: buildStrategyHighlights(draft, backtestDefaults),
          };
        });

        setStrategies(mapped);
      } catch (error) {
        console.error('[BrokerPage] 전략 목록 로드 실패:', error);
      }
    };

    void loadWorkspaceStrategies();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    didSyncSelectedStrategyFromActiveSessionRef.current = false;
  }, [currentTradingMode]);

  useEffect(() => {
    if (strategies.length === 0) {
      return;
    }

    if (!didSyncSelectedStrategyFromActiveSessionRef.current && activeSession) {
      const activeStrategyId = String(activeSession.strategyId);
      const hasActiveStrategy = strategies.some((strategy) => strategy.id === activeStrategyId);
      if (hasActiveStrategy) {
        if (selectedStrategy !== activeStrategyId) {
          setSelectedStrategy(activeStrategyId);
        }
        didSyncSelectedStrategyFromActiveSessionRef.current = true;
        return;
      }
    }

    const exists = strategies.some((strategy) => strategy.id === selectedStrategy);
    if (!exists) {
      setSelectedStrategy(strategies[0].id);
    }
  }, [activeSession, selectedStrategy, strategies]);

  useEffect(() => {
    if (!isCurrentModeConnected) {
      setHoldings([]);
      setHoldingsLoading(false);
      setHoldingsError(null);
      return;
    }

    let active = true;
    let isFirstLoad = true;
    const tradingMode = currentTradingMode;

    const loadHoldings = async () => {
      if (!active) {
        return;
      }
      if (isFirstLoad) {
        setHoldingsLoading(true);
      }
      try {
        const data = await getBrokerHoldings(tradingMode);
        if (!active) {
          return;
        }
        setHoldings(data);
        setHoldingsError(null);
      } catch (error) {
        if (!active) {
          return;
        }
        console.error('[BrokerPage] 보유 종목 로드 실패:', error);
        setHoldingsError('보유 종목을 불러오지 못했습니다.');
      } finally {
        if (active && isFirstLoad) {
          setHoldingsLoading(false);
          isFirstLoad = false;
        }
      }
    };

    void loadHoldings();
    const intervalId = setInterval(() => {
      void loadHoldings();
    }, 15000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [currentTradingMode, isCurrentModeConnected]);

  useEffect(() => {
    if (!isCurrentModeConnected) {
      setOrders([]);
      setOrderActivities([]);
      setOrdersLoading(false);
      setOrdersError(null);
      return;
    }

    let active = true;
    const tradingMode = currentTradingMode;

    const loadOrders = async (initial = false) => {
      if (!active) return;
      if (initial) {
        setOrdersLoading(true);
      }
      try {
        const activity = await getTradingActivity(tradingMode, 50);
        if (!active) return;
        setOrders(toOrderRows(activity.orders));
        setOrderActivities(activity.orders);
        setOrdersError(null);
      } catch (error) {
        if (!active) return;
        console.error('[BrokerPage] 주문/체결 로드 실패:', error);
        setOrdersError('주문/체결 데이터를 불러오지 못했습니다.');
      } finally {
        if (active && initial) {
          setOrdersLoading(false);
        }
      }
    };

    void loadOrders(true);
    const intervalId = setInterval(() => {
      void loadOrders(false);
    }, 5000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [currentTradingMode, isCurrentModeConnected]);

  useEffect(() => {
    if (!isCurrentModeConnected) {
      setActiveSession(null);
      setSessionStatus('IDLE');
      setControlError(null);
      setControlSubmitting(false);
      return;
    }

    let active = true;
    const currentMode = currentTradingMode;

    const loadActiveSession = async () => {
      try {
        const sessions = await getActiveSessions();
        if (!active) return;

        const sessionInMode =
          sessions.find((session) => session.tradingMode === currentMode) ?? null;
        applySessionState(sessionInMode);
      } catch (error) {
        if (!active) return;
        console.error('[BrokerPage] 활성 세션 로드 실패:', error);
      }
    };

    void loadActiveSession();
    const intervalId = setInterval(() => {
      void loadActiveSession();
    }, 5000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [currentTradingMode, isCurrentModeConnected]);

  useEffect(() => {
    if (!isCurrentModeConnected) {
      setAuditLogs([]);
      return;
    }

    let active = true;
    const loadAuditLogs = async () => {
      try {
        const logs = await getTradingAuditLogs(currentTradingMode, 120);
        if (!active) return;
        setAuditLogs(logs);
      } catch (error) {
        if (!active) return;
        console.error('[BrokerPage] 감사 로그 로드 실패:', error);
      }
    };

    void loadAuditLogs();
    const intervalId = setInterval(() => {
      void loadAuditLogs();
    }, 5000);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [currentTradingMode, isCurrentModeConnected]);

  const refreshOrdersOnce = async () => {
    const activity = await getTradingActivity(currentTradingMode, 50);
    setOrders(toOrderRows(activity.orders));
    setOrderActivities(activity.orders);
    setOrdersError(null);
  };

  const refreshAuditLogsOnce = async () => {
    const logs = await getTradingAuditLogs(currentTradingMode, 120);
    setAuditLogs(logs);
  };

  const refreshBrokerStatusOnce = async () => {
    try {
      await fetchBrokerStatus();
    } catch {
      // ignore
    }
  };

  const handleManualBalanceRefresh = async () => {
    if (isBalanceRefreshing || balanceRefreshCooldownMs > 0) {
      return;
    }
    try {
      setIsBalanceRefreshing(true);
      await refreshBrokerStatusOnce();
    } finally {
      setIsBalanceRefreshing(false);
      setNextBalanceRefreshAt(Date.now() + BALANCE_REFRESH_COOLDOWN_MS);
    }
  };

  const handleStartOrSwitchStrategy = async () => {
    const strategyId = Number(selectedStrategy);
    if (!Number.isFinite(strategyId) || strategyId <= 0) {
      setControlError('적용할 전략을 먼저 선택해주세요.');
      return;
    }
    if (
      (sessionStatus === 'RUNNING' || sessionStatus === 'PAUSED') &&
      activeSession &&
      activeSession.strategyId === strategyId
    ) {
      setControlError('이미 적용된 전략입니다. 전략을 변경한 뒤 적용해주세요.');
      return;
    }
    try {
      setControlSubmitting(true);
      const session = await startTrading(strategyId, currentTradingMode);
      applySessionState(session);
      setControlError(null);
      await refreshOrdersOnce();
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 자동매매 시작/전략 적용 실패:', error);
      const apiError = error as { response?: { data?: { error?: { message?: string } } } };
      setControlError(
        apiError?.response?.data?.error?.message ?? '자동매매 시작 또는 전략 적용에 실패했습니다.',
      );
    } finally {
      setControlSubmitting(false);
    }
  };

  const handlePauseTrading = async () => {
    try {
      setControlSubmitting(true);
      const session = await pauseTrading(currentTradingMode);
      applySessionState(session);
      setControlError(null);
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 자동매매 일시정지 실패:', error);
      const apiError = error as { response?: { data?: { error?: { message?: string } } } };
      setControlError(
        apiError?.response?.data?.error?.message ?? '자동매매 일시정지에 실패했습니다.',
      );
    } finally {
      setControlSubmitting(false);
    }
  };

  const handleResumeTrading = async () => {
    try {
      setControlSubmitting(true);
      const session = await resumeTrading(currentTradingMode);
      applySessionState(session);
      setControlError(null);
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 자동매매 재개 실패:', error);
      const apiError = error as { response?: { data?: { error?: { message?: string } } } };
      setControlError(apiError?.response?.data?.error?.message ?? '자동매매 재개에 실패했습니다.');
    } finally {
      setControlSubmitting(false);
    }
  };

  const handleStopTrading = async (mode: StopType) => {
    try {
      setControlSubmitting(true);
      const session = await stopTrading(mode, currentTradingMode);
      applySessionState(session);
      setControlError(null);
      await refreshOrdersOnce();
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 자동매매 중단 실패:', error);
      const apiError = error as { response?: { data?: { error?: { message?: string } } } };
      setControlError(apiError?.response?.data?.error?.message ?? '자동매매 중단에 실패했습니다.');
    } finally {
      setControlSubmitting(false);
    }
  };

  const handleRetryOrder = async (orderId: number) => {
    try {
      setRetryingOrderId(orderId);
      await retryTradingOrderNow(orderId);
      await refreshOrdersOnce();
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 주문 재시도 실패:', error);
      setOrdersError('주문 재시도에 실패했습니다.');
    } finally {
      setRetryingOrderId(null);
    }
  };

  const handleExecuteOrderNow = async (orderId: number) => {
    try {
      setExecutingNowOrderId(orderId);
      await executeScheduledTradingOrderNow(orderId);
      await refreshOrdersOnce();
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 주문 즉시집행 전환 실패:', error);
      setOrdersError('주문 즉시집행 요청에 실패했습니다.');
    } finally {
      setExecutingNowOrderId(null);
    }
  };

  const handleExecuteAllOrdersNow = async () => {
    try {
      setExecuteNowAllSubmitting(true);
      await executeScheduledTradingOrdersNowBatch(currentTradingMode);
      await refreshOrdersOnce();
      await refreshAuditLogsOnce();
    } catch (error) {
      console.error('[BrokerPage] 주문 즉시집행 일괄 전환 실패:', error);
      setOrdersError('주문 즉시집행 일괄 요청에 실패했습니다.');
    } finally {
      setExecuteNowAllSubmitting(false);
    }
  };

  const resolveSymbolId = async (symbolCode: string) => {
    const normalizedCode = symbolCode.trim();
    if (!normalizedCode) {
      return null;
    }

    if (symbolIdByCode[normalizedCode]) {
      return symbolIdByCode[normalizedCode];
    }

    try {
      const response = await querySymbols({
        keyword: normalizedCode,
        page: 0,
        size: 20,
      });
      const normalizedCodeWithoutPrefix = normalizedCode.replace(/^A/i, '');
      const exact = response.content.find((item) => {
        const itemCodeWithoutPrefix = item.code.replace(/^A/i, '');
        return (
          item.code === normalizedCode || itemCodeWithoutPrefix === normalizedCodeWithoutPrefix
        );
      });

      if (exact?.id && exact.id > 0) {
        setSymbolIdByCode((prev) => ({ ...prev, [normalizedCode]: exact.id }));
        return exact.id;
      }
    } catch (error) {
      console.error('[BrokerPage] 종목코드 -> symbol_id 조회 실패:', error);
    }

    return null;
  };

  const handleMoveToMarketData = async (order: OrderRow) => {
    const params = new URLSearchParams();
    params.set('symbol', order.symbol);
    params.set('name', order.name);

    const symbolId = order.symbolId ?? (await resolveSymbolId(order.symbol));
    if (symbolId && symbolId > 0) {
      params.set('symbol_id', String(symbolId));
    }

    router.push(`/market-data?${params.toString()}`);
  };

  const handleMovePositionToMarketData = async (position: PositionRow) => {
    const params = new URLSearchParams();
    params.set('symbol', position.symbol);
    params.set('name', position.name);

    const symbolId = await resolveSymbolId(position.symbol);
    if (symbolId && symbolId > 0) {
      params.set('symbol_id', String(symbolId));
    }

    router.push(`/market-data?${params.toString()}`);
  };

  const positionRows: PositionRow[] = toPositionRowsFromHoldings(holdings);
  const selectedStrategyName =
    strategies.find((strategy) => strategy.id === selectedStrategy)?.name ?? null;
  const selectedStrategyInfo =
    strategies.find((strategy) => strategy.id === selectedStrategy) ?? null;
  const effectiveRebalanceCycle =
    selectedStrategyInfo?.rebalanceCycle ?? strategies[0]?.rebalanceCycle ?? null;
  const effectiveRebalanceCycleLabel = effectiveRebalanceCycle
    ? (BROKER_REBALANCE_LABELS[effectiveRebalanceCycle] ?? effectiveRebalanceCycle)
    : strategies.length > 0
      ? '전략 설정 확인 필요'
      : '전략 없음';
  const selectedStrategyId = Number(selectedStrategy);
  const canApplyStrategy = Boolean(
    activeSession &&
    Number.isFinite(selectedStrategyId) &&
    selectedStrategyId > 0 &&
    activeSession.strategyId !== selectedStrategyId,
  );
  const scopedOrderActivities = activeSession
    ? orderActivities.filter((order) => order.sessionId === activeSession.sessionId)
    : orderActivities;

  const nextDayScheduledOrders = scopedOrderActivities.filter((order) =>
    isFutureScheduledBatchOrder(order),
  );
  const nextDayOpeningBuyOrders = scopedOrderActivities.filter((order) =>
    isExecuteNowOpeningBuyOrder(order),
  );
  const executeNowEligibleCount = nextDayOpeningBuyOrders.length;
  const nextDayOrderCount = nextDayScheduledOrders.length;

  const untilCloseLabel = (() => {
    const now = new Date(nowMs);
    const close = new Date(now);
    close.setHours(15, 30, 0, 0);
    return formatDuration(close.getTime() - now.getTime());
  })();

  const lastRebalanceAt = (() => {
    const rebalanceTimeCandidates = scopedOrderActivities
      .filter(
        (order) => order.orderType === 'REBALANCE_BUY' || order.orderType === 'REBALANCE_SELL',
      )
      .map((order) => order.filledAt ?? order.sentAt ?? order.queuedAt ?? order.requestedAt)
      .filter((value): value is string => Boolean(value));

    if (rebalanceTimeCandidates.length === 0) {
      return null;
    }
    return rebalanceTimeCandidates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  })();

  const nextRebalanceAt = (() => {
    const cycle = effectiveRebalanceCycle;
    if (!cycle) {
      return null;
    }

    const baseTime = lastRebalanceAt ?? activeSession?.startedAt ?? null;
    if (!baseTime) {
      return null;
    }
    const baseDate = new Date(baseTime);
    if (Number.isNaN(baseDate.getTime())) {
      return null;
    }

    let candidate = normalizeToOpenDayNine(baseDate);
    const now = new Date(nowMs);
    let safety = 0;
    while (candidate.getTime() <= now.getTime() && safety < 120) {
      candidate = normalizeToOpenDayNine(addByRebalanceCycle(candidate, cycle));
      safety += 1;
    }

    return Number.isNaN(candidate.getTime()) ? null : candidate.toISOString();
  })();

  const lastError = (() => {
    const latestFailed = scopedOrderActivities
      .filter((order) => order.status === 'FAILED')
      .sort((a, b) => {
        const aTime = new Date(a.failedAt ?? a.requestedAt).getTime();
        const bTime = new Date(b.failedAt ?? b.requestedAt).getTime();
        return bTime - aTime;
      })[0];

    if (!latestFailed) {
      return null;
    }
    const reason = latestFailed.failReason ?? latestFailed.lastErrorCode ?? '주문 실패';
    return `${reason} (${formatTime(latestFailed.failedAt ?? latestFailed.requestedAt)})`;
  })();

  const sessionStatusSummaryLabel: Record<SessionStatus, string> = {
    IDLE: '대기',
    RUNNING: '운용 중',
    PAUSED: '일시정지',
    STOPPED: '중지됨',
  };

  const orderableCashNumber = toNumber(currentConnection.balance);
  const hasOrderableCash = orderableCashNumber != null && orderableCashNumber >= 0;
  const preflightPassedCount = [
    isCurrentModeConnected,
    Boolean(selectedStrategyName),
    hasOrderableCash,
    currentConnection.marketOpen,
  ].filter(Boolean).length;

  const preflightSummary = `${preflightPassedCount}/4 통과 · ${hasOrderableCash ? `${fmt(Math.floor(orderableCashNumber))}원` : '현금 조회 필요'}`;
  const marketStatusSummary =
    currentConnection.marketStatus?.trim() || (currentConnection.marketOpen ? '개장 중' : '휴장');
  const intradaySummary = `${marketStatusSummary} · 익일 주문 ${nextDayOrderCount}건`;
  const sessionSummary = `${sessionStatusSummaryLabel[sessionStatus]} · ${lastError ? '오류 있음' : '오류 없음'}`;

  const auditEntries: AuditEntry[] = (() => {
    const userLabel =
      authUser?.nickname?.trim() || (authUser?.id ? `user#${authUser.id}` : '현재 사용자');
    const actionLabelMap: Record<TradingAuditLog['action'], string> = {
      START: '세션 시작',
      STOP: '세션 중지',
      SWITCH_STRATEGY: '전략 변경',
      SWITCH_TRADING_MODE: '모드 변경',
      PAUSE: '일시정지',
      RESUME: '재개',
    };

    return auditLogs
      .map((log) => ({
        id: `audit-${log.auditLogId}`,
        timeLabel: formatDateTime(log.createdAt),
        timeMs: toMs(log.createdAt),
        user: userLabel,
        action: actionLabelMap[log.action] ?? log.action,
        detail: log.detail ?? '-',
      }))
      .sort((a, b) => b.timeMs - a.timeMs)
      .slice(0, 120);
  })();

  const handleKillSwitchConfirm = async () => {
    await handleStopTrading('MARKET');
    setShowKillSwitch(false);
  };

  // ── API 미연결 → 기존 API 키 등록 UI
  if (isInitializing) {
    return (
      <div className="flex flex-col bg-[#faf9f5]" style={{ height: 'calc(100vh - 3.5rem)' }}>
        <TopStatusBar
          isConnected={false}
          status="IDLE"
          hasStrategy={false}
          canApplyStrategy={false}
          isSubmitting={false}
          onStart={() => {}}
          onPause={() => {}}
          onResume={() => {}}
          onStop={() => {}}
        />
        <main className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-3 text-zinc-500">
            <Loader2 size={20} className="animate-spin" />
            <span>연동 상태 확인 중...</span>
          </div>
        </main>
      </div>
    );
  }

  if (!isCurrentModeConnected) {
    return (
      <div className="flex flex-col bg-[#faf9f5]" style={{ height: 'calc(100vh - 3.5rem)' }}>
        <TopStatusBar
          isConnected={false}
          status="IDLE"
          hasStrategy={false}
          canApplyStrategy={false}
          isSubmitting={false}
          onStart={() => {}}
          onPause={() => {}}
          onResume={() => {}}
          onStop={() => {}}
        />
        <main className="relative flex flex-1 flex-col items-center overflow-y-auto px-4 py-8">
          <div className="relative w-full max-w-3xl">
            <section className="animate-fade-in w-full">
              {investmentMode === 'paper' ? (
                <PaperTradingForm onOpenGuide={() => setIsGuideModalOpen(true)} />
              ) : (
                <LiveTradingForm onOpenGuide={() => setIsGuideModalOpen(true)} />
              )}
            </section>
          </div>
          <IntegrationGuideModal
            key={String(isGuideModalOpen)}
            isOpen={isGuideModalOpen}
            onClose={() => setIsGuideModalOpen(false)}
          />
        </main>
      </div>
    );
  }

  console.log('[DEBUG] BrokerPage Rendering Dashboard - investmentMode:', investmentMode);

  // ── API 연결됨 → 트레이딩 대시보드
  return (
    <div className="flex flex-col bg-[#faf9f5]" style={{ height: 'calc(100vh - 3.5rem)' }}>
      {/* ① 상단 고정 바 */}
      <TopStatusBar
        isConnected={true}
        onKillSwitch={() => setShowKillSwitch(true)}
        // 실행 제어 props 전달 (확인 모달 트리거로 연결)
        status={sessionStatus}
        hasStrategy={Boolean(selectedStrategy)}
        canApplyStrategy={canApplyStrategy}
        isSubmitting={controlSubmitting}
        onStart={() => setActiveConfirmModal('START')}
        onPause={() => setActiveConfirmModal('PAUSE')}
        onResume={() => setActiveConfirmModal('RESUME')}
        onStop={() => setActiveConfirmModal('STOP')}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* ── 메인 콘텐츠 ── */}
        <main className="hide-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {/* ⑦ 포지션 패널 */}
          <PositionsPanel
            positions={positionRows}
            isLoading={isCurrentModeConnected && holdingsLoading}
            errorMessage={isCurrentModeConnected ? holdingsError : null}
            onMoveToMarketData={handleMovePositionToMarketData}
          />

          {/* ⑧ 주문/체결 패널 */}
          <OrdersPanel
            orders={orders}
            sessionStatus={sessionStatus}
            isLoading={isCurrentModeConnected && ordersLoading}
            errorMessage={isCurrentModeConnected ? ordersError : null}
            onRetry={handleRetryOrder}
            retryingOrderId={retryingOrderId}
            onExecuteNow={handleExecuteOrderNow}
            executingNowOrderId={executingNowOrderId}
            onExecuteNowAll={handleExecuteAllOrdersNow}
            executeNowEligibleCount={executeNowEligibleCount}
            isExecuteNowAllSubmitting={executeNowAllSubmitting}
            onMoveToMarketData={handleMoveToMarketData}
          />

          {/* ⑨ 이벤트/감사 로그 */}
          <AuditTrailPanel entries={auditEntries} />
        </main>

        {/* ── 우측 사이드바 ── */}
        <aside className="hide-scrollbar flex w-[300px] flex-shrink-0 flex-col gap-3 overflow-y-auto border-l border-zinc-200 bg-[#faf9f5] p-4">
          {/* ② 연결 상태 패널 (세로형) */}
          <ConnectionStatusCard
            isConnected={isCurrentModeConnected}
            connection={currentConnection}
          />

          {/* ③ 전략 선택 + 신뢰정보 */}
          <StrategySelector
            strategies={strategies}
            selected={selectedStrategy}
            onSelect={setSelectedStrategy}
          />

          {/* ④ Pre-flight */}
          <SidebarAccordionSection title="Pre-flight" summary={preflightSummary}>
            <PreflightChecklist
              isConnected={isCurrentModeConnected}
              strategyName={selectedStrategyName}
              orderableCash={currentConnection.balance}
              marketOpen={currentConnection.marketOpen}
              marketStatus={currentConnection.marketStatus}
              onRefreshCash={handleManualBalanceRefresh}
              isRefreshingCash={isBalanceRefreshing}
              refreshCooldownMs={balanceRefreshCooldownMs}
            />
          </SidebarAccordionSection>

          <SidebarAccordionSection title="장중 실행 안내" summary={intradaySummary}>
            <IntradayFeedbackPanel
              sessionStatus={sessionStatus}
              marketOpen={currentConnection.marketOpen}
              marketStatus={currentConnection.marketStatus}
              untilCloseLabel={untilCloseLabel}
              nextDayOrderCount={nextDayOrderCount}
              rebalanceCycleLabel={effectiveRebalanceCycleLabel}
              feeAssumption={selectedStrategyInfo?.feeAssumption ?? '0.1%'}
              slippageAssumption={selectedStrategyInfo?.slippageAssumption ?? '0.05%'}
            />
          </SidebarAccordionSection>

          {/* ⑤ 세션 상태 */}
          <SidebarAccordionSection title="세션 상태" summary={sessionSummary}>
            <SessionStatusPanel
              status={sessionStatus}
              startedAt={activeSession?.startedAt ?? null}
              lastRebalanceAt={lastRebalanceAt}
              nextRebalanceAt={nextRebalanceAt}
              lastError={lastError}
            />
          </SidebarAccordionSection>
        </aside>
      </div>

      {/* ⑩+α 킬스위치 모달 */}
      {showKillSwitch && (
        <KillSwitchModal
          onConfirm={() => {
            handleKillSwitchConfirm();
          }}
          onCancel={() => setShowKillSwitch(false)}
        />
      )}

      {/* ⑪ 각종 액션 확인 모달 */}
      {activeConfirmModal === 'START' && (
        <ActionConfirmModal
          type="START"
          onConfirm={() => {
            handleStartOrSwitchStrategy();
            setActiveConfirmModal(null);
          }}
          onCancel={() => setActiveConfirmModal(null)}
        />
      )}
      {activeConfirmModal === 'PAUSE' && (
        <ActionConfirmModal
          type="PAUSE"
          onConfirm={() => {
            handlePauseTrading();
            setActiveConfirmModal(null);
          }}
          onCancel={() => setActiveConfirmModal(null)}
        />
      )}
      {activeConfirmModal === 'RESUME' && (
        <ActionConfirmModal
          type="RESUME"
          onConfirm={() => {
            handleResumeTrading();
            setActiveConfirmModal(null);
          }}
          onCancel={() => setActiveConfirmModal(null)}
        />
      )}
      {activeConfirmModal === 'STOP' && (
        <ActionConfirmModal
          type="STOP"
          onConfirm={() => {
            handleStopTrading('KEEP');
            setActiveConfirmModal(null);
          }}
          onCancel={() => setActiveConfirmModal(null)}
        />
      )}
    </div>
  );
}
