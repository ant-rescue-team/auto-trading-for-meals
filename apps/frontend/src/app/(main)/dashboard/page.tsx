'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  AlertTriangle,
  XCircle,
  FlaskConical,
  Swords,
  ShieldCheck,
  Layers,
  Wand2,
  Star,
  ChevronRight,
  Pause,
  Settings,
  Clock,
  CheckCircle,
  Zap,
  Play,
  Link,
  ExternalLink,
  OctagonX,
  RefreshCcw,
  X,
} from 'lucide-react';

// ─────────────────────────────────────────────
// cn utility
// ─────────────────────────────────────────────
function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

// ─────────────────────────────────────────────
// Color constants (oatmeal design system)
// ─────────────────────────────────────────────
const PROFIT = '#16a34a';
const LOSS = '#dc2626';

// ─────────────────────────────────────────────
// Type definitions
// ─────────────────────────────────────────────
interface StrategyDef {
  id: string;
  name: string;
  icon: React.ElementType;
  color: string;
  badgeColor: string;
  status: 'active' | 'paused' | 'backtest';
  description: string;
  isRunning: boolean;
  kpis: {
    totalAsset: string;
    dailyReturn: string;
    dailyReturnPercent: number;
    totalReturn: string;
    returnPositive: boolean;
    mdd: string;
    winRate: string;
  };
  config: {
    maxLeverage: string;
    rebalancePeriod: string;
    targetVolatility: string;
  };
  equityData: { date: string; value: number }[];
  holdings: {
    name: string;
    code: string;
    qty: number;
    avgPrice: number;
    currentPrice: number;
    pnl: number;
  }[];
  recentTrades: {
    time: string;
    type: 'BUY' | 'SELL';
    stock: string;
    price: number;
    qty: number;
    pnl?: number;
  }[];
  logs: { time: string; type: 'INFO' | 'WARN' | 'ERROR'; msg: string }[];
}

// ─────────────────────────────────────────────
// Strategy data
// ─────────────────────────────────────────────
const STRATEGIES: StrategyDef[] = [
  {
    id: 'aggressive',
    name: '상승장 시 공격적 전략',
    icon: Swords,
    color: 'text-[#16a34a]',
    badgeColor: 'bg-[#16a34a]/10 text-[#16a34a] border-[#16a34a]/20',
    status: 'active',
    isRunning: true,
    description: '모멘텀 기반 레버리지 추세 추종 전략',
    kpis: {
      totalAsset: '8,420,000',
      dailyReturn: '+240,000',
      dailyReturnPercent: 1.5,
      totalReturn: '+24.8%',
      returnPositive: true,
      mdd: '-8.5%',
      winRate: '62%',
    },
    config: { maxLeverage: '1.5x', rebalancePeriod: 'Daily', targetVolatility: '2.5%' },
    equityData: [
      { date: '1월', value: 5000000 },
      { date: '2월', value: 5250000 },
      { date: '3월', value: 5600000 },
      { date: '4월', value: 5450000 },
      { date: '5월', value: 6100000 },
      { date: '6월', value: 6800000 },
      { date: '7월', value: 7200000 },
      { date: '8월', value: 6900000 },
      { date: '9월', value: 7500000 },
      { date: '10월', value: 7800000 },
      { date: '11월', value: 8100000 },
      { date: '12월', value: 8420000 },
    ],
    holdings: [
      {
        name: '삼성전자',
        code: '005930',
        qty: 30,
        avgPrice: 72000,
        currentPrice: 78500,
        pnl: 9.03,
      },
      {
        name: 'SK하이닉스',
        code: '000660',
        qty: 15,
        avgPrice: 135000,
        currentPrice: 148200,
        pnl: 9.78,
      },
      {
        name: '현대자동차',
        code: '005380',
        qty: 10,
        avgPrice: 198000,
        currentPrice: 225000,
        pnl: 13.64,
      },
    ],
    recentTrades: [
      { time: '14:32:15', type: 'BUY', stock: '삼성전자', price: 78500, qty: 15 },
      { time: '13:45:20', type: 'SELL', stock: 'LG화학', price: 385000, qty: 5, pnl: 4.2 },
      { time: '12:30:10', type: 'BUY', stock: 'SK하이닉스', price: 148200, qty: 10 },
      { time: '11:15:45', type: 'SELL', stock: '포스코홀딩스', price: 362000, qty: 8, pnl: -2.1 },
    ],
    logs: [
      { time: '14:32:15', type: 'INFO', msg: '삼성전자 골든크로스 감지 - 추가 매수 신호' },
      { time: '14:15:02', type: 'INFO', msg: 'SK하이닉스 모멘텀 강세 지속 확인' },
      { time: '13:45:20', type: 'WARN', msg: '현대차 RSI 72 - 과매수 접근 주의' },
      { time: '13:30:00', type: 'INFO', msg: '전략 리밸런싱 스캔 완료' },
      { time: '12:50:12', type: 'INFO', msg: 'KOSPI 상승 추세 확인 - 공격 비중 유지' },
    ],
  },
  {
    id: 'hedge',
    name: '하락장 시 헤지 전략',
    icon: ShieldCheck,
    color: 'text-sky-500',
    badgeColor: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
    status: 'active',
    isRunning: true,
    description: '인버스 ETF + 방어주 편입 하락 방어 전략',
    kpis: {
      totalAsset: '3,200,000',
      dailyReturn: '+45,000',
      dailyReturnPercent: 0.8,
      totalReturn: '+5.2%',
      returnPositive: true,
      mdd: '-2.1%',
      winRate: '71%',
    },
    config: { maxLeverage: '1x', rebalancePeriod: 'Weekly', targetVolatility: '1.5%' },
    equityData: [
      { date: '1월', value: 3000000 },
      { date: '2월', value: 3020000 },
      { date: '3월', value: 3050000 },
      { date: '4월', value: 3080000 },
      { date: '5월', value: 3030000 },
      { date: '6월', value: 3100000 },
      { date: '7월', value: 3120000 },
      { date: '8월', value: 3140000 },
      { date: '9월', value: 3160000 },
      { date: '10월', value: 3180000 },
      { date: '11월', value: 3190000 },
      { date: '12월', value: 3200000 },
    ],
    holdings: [
      {
        name: 'KODEX 인버스',
        code: '114800',
        qty: 100,
        avgPrice: 5200,
        currentPrice: 5350,
        pnl: 2.88,
      },
      { name: 'KT', code: '030200', qty: 50, avgPrice: 38000, currentPrice: 39500, pnl: 3.95 },
      {
        name: '한국전력',
        code: '015760',
        qty: 30,
        avgPrice: 21000,
        currentPrice: 22500,
        pnl: 7.14,
      },
    ],
    recentTrades: [
      { time: '14:30:00', type: 'BUY', stock: 'KODEX 인버스', price: 5350, qty: 50 },
      { time: '13:55:30', type: 'SELL', stock: '한국전력', price: 22500, qty: 15, pnl: 2.8 },
    ],
    logs: [
      { time: '14:30:00', type: 'INFO', msg: '인버스 ETF 비중 15% 유지 중' },
      { time: '13:55:30', type: 'INFO', msg: 'KT 배당수익률 5.2% - 방어 포지션 적합' },
      { time: '13:20:10', type: 'WARN', msg: 'KOSPI VIX 18.5 - 변동성 소폭 상승' },
      { time: '12:40:00', type: 'INFO', msg: '한국전력 지지선 확인 - 포지션 유지' },
    ],
  },
  {
    id: 'base',
    name: '기본 상시 전략',
    icon: Layers,
    color: 'text-amber-500',
    badgeColor: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
    status: 'active',
    isRunning: true,
    description: '이동평균선 기반 안정적 추세 추종 전략',
    kpis: {
      totalAsset: '5,800,000',
      dailyReturn: '+87,000',
      dailyReturnPercent: 1.2,
      totalReturn: '+12.4%',
      returnPositive: true,
      mdd: '-4.2%',
      winRate: '58%',
    },
    config: { maxLeverage: '1x', rebalancePeriod: 'Daily', targetVolatility: '1.8%' },
    equityData: [
      { date: '1월', value: 5000000 },
      { date: '2월', value: 5100000 },
      { date: '3월', value: 5050000 },
      { date: '4월', value: 5200000 },
      { date: '5월', value: 5350000 },
      { date: '6월', value: 5280000 },
      { date: '7월', value: 5400000 },
      { date: '8월', value: 5550000 },
      { date: '9월', value: 5480000 },
      { date: '10월', value: 5620000 },
      { date: '11월', value: 5700000 },
      { date: '12월', value: 5800000 },
    ],
    holdings: [
      {
        name: '삼성전자',
        code: '005930',
        qty: 20,
        avgPrice: 72000,
        currentPrice: 78500,
        pnl: 9.03,
      },
      { name: '카카오', code: '035720', qty: 30, avgPrice: 52000, currentPrice: 55800, pnl: 7.31 },
      {
        name: 'NAVER',
        code: '035420',
        qty: 10,
        avgPrice: 215000,
        currentPrice: 198500,
        pnl: -7.67,
      },
      {
        name: '셀트리온',
        code: '068270',
        qty: 25,
        avgPrice: 178000,
        currentPrice: 192500,
        pnl: 8.15,
      },
    ],
    recentTrades: [
      { time: '14:32:18', type: 'BUY', stock: '삼성전자', price: 78500, qty: 10 },
      { time: '14:15:02', type: 'SELL', stock: 'NAVER', price: 198500, qty: 5, pnl: -3.5 },
      { time: '13:58:44', type: 'BUY', stock: 'SK하이닉스', price: 148200, qty: 8 },
    ],
    logs: [
      { time: '14:32:18', type: 'INFO', msg: '삼성전자 10주 매수 체결 완료 (78,500원)' },
      { time: '14:15:02', type: 'WARN', msg: 'NAVER RSI 72.5 - 과매수 구간 진입 경고' },
      { time: '13:58:44', type: 'INFO', msg: 'SK하이닉스 5일 이동평균선 상향 돌파' },
      { time: '13:15:33', type: 'ERROR', msg: 'LG에너지솔루션 손절매 조건 도달 (-8.33%)' },
      { time: '12:50:12', type: 'WARN', msg: '현대자동차 거래량 급증 감지 (평균 대비 240%)' },
    ],
  },
  {
    id: 'allround',
    name: '만능 전략',
    icon: Wand2,
    color: 'text-[var(--color-oatmeal-brown)]',
    badgeColor: 'bg-[#7a6e4d]/10 text-[#7a6e4d] border-[#7a6e4d]/20',
    status: 'paused',
    isRunning: false,
    description: 'AI 기반 멀티팩터 적응형 전략',
    kpis: {
      totalAsset: '2,100,000',
      dailyReturn: '-12,000',
      dailyReturnPercent: -0.3,
      totalReturn: '+8.7%',
      returnPositive: true,
      mdd: '-3.8%',
      winRate: '65%',
    },
    config: { maxLeverage: '1.2x', rebalancePeriod: 'Hourly', targetVolatility: '2%' },
    equityData: [
      { date: '1월', value: 2000000 },
      { date: '2월', value: 2020000 },
      { date: '3월', value: 2060000 },
      { date: '4월', value: 2040000 },
      { date: '5월', value: 2080000 },
      { date: '6월', value: 2050000 },
      { date: '7월', value: 2090000 },
      { date: '8월', value: 2070000 },
      { date: '9월', value: 2060000 },
      { date: '10월', value: 2080000 },
      { date: '11월', value: 2090000 },
      { date: '12월', value: 2100000 },
    ],
    holdings: [
      {
        name: 'KODEX 200',
        code: '069500',
        qty: 40,
        avgPrice: 35000,
        currentPrice: 36200,
        pnl: 3.43,
      },
      {
        name: 'TIGER 미국S&P500',
        code: '360750',
        qty: 20,
        avgPrice: 15800,
        currentPrice: 16900,
        pnl: 6.96,
      },
    ],
    recentTrades: [{ time: '09:05:00', type: 'BUY', stock: 'KODEX 200', price: 36200, qty: 20 }],
    logs: [
      { time: '09:00:00', type: 'WARN', msg: '전략 일시정지 상태 - 시장 조건 미충족' },
      { time: '08:55:00', type: 'INFO', msg: '멀티팩터 스코어 계산 완료' },
    ],
  },
  {
    id: 'custom',
    name: '나만의 전략',
    icon: Star,
    color: 'text-purple-500',
    badgeColor: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
    status: 'backtest',
    isRunning: false,
    description: '사용자 커스텀 지표 조합 전략',
    kpis: {
      totalAsset: '1,500,000',
      dailyReturn: '-35,000',
      dailyReturnPercent: -1.2,
      totalReturn: '-2.3%',
      returnPositive: false,
      mdd: '-6.1%',
      winRate: '48%',
    },
    config: { maxLeverage: '1x', rebalancePeriod: 'Manual', targetVolatility: '3%' },
    equityData: [
      { date: '1월', value: 1500000 },
      { date: '2월', value: 1520000 },
      { date: '3월', value: 1480000 },
      { date: '4월', value: 1460000 },
      { date: '5월', value: 1490000 },
      { date: '6월', value: 1470000 },
      { date: '7월', value: 1440000 },
      { date: '8월', value: 1410000 },
      { date: '9월', value: 1430000 },
      { date: '10월', value: 1450000 },
      { date: '11월', value: 1470000 },
      { date: '12월', value: 1500000 },
    ],
    holdings: [
      {
        name: '포스코홀딩스',
        code: '005490',
        qty: 8,
        avgPrice: 385000,
        currentPrice: 362000,
        pnl: -5.97,
      },
      {
        name: 'LG에너지솔루션',
        code: '373220',
        qty: 5,
        avgPrice: 420000,
        currentPrice: 385000,
        pnl: -8.33,
      },
    ],
    recentTrades: [
      { time: '10:00:00', type: 'SELL', stock: '포스코홀딩스', price: 362000, qty: 3, pnl: -4.5 },
    ],
    logs: [
      { time: '10:00:00', type: 'INFO', msg: '백테스트 모드 - 2023.01~2024.12 구간 실행 중' },
      { time: '09:58:00', type: 'WARN', msg: '승률 48% - 전략 최적화 필요' },
      { time: '09:55:00', type: 'ERROR', msg: 'MDD -6.1% 기록 - 리스크 관리 검토' },
    ],
  },
];

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
const STATUS_CONFIG = {
  active: { label: '운용 중', className: 'bg-[#16a34a]/10 text-[#16a34a] border-[#16a34a]/20' },
  paused: { label: '일시정지', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  backtest: { label: '백테스트', className: 'bg-sky-500/10 text-sky-600 border-sky-500/20' },
};

const LOG_CONFIG = {
  INFO: { icon: Info, className: 'bg-[#7a6e4d]/10 text-[#7a6e4d] border-[#7a6e4d]/20' },
  WARN: { icon: AlertTriangle, className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  ERROR: { icon: XCircle, className: 'bg-[#dc2626]/10 text-[#dc2626] border-[#dc2626]/20' },
};

function formatKRW(value: number) {
  return new Intl.NumberFormat('ko-KR').format(value);
}

// ─────────────────────────────────────────────
// Custom chart tooltip
// ─────────────────────────────────────────────
function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-lg">
        <p className="text-xs text-zinc-500">{label}</p>
        <p className="font-mono text-sm font-semibold">₩{formatKRW(payload[0].value)}</p>
      </div>
    );
  }
  return null;
}

// ─────────────────────────────────────────────
// Skeleton
// ─────────────────────────────────────────────
function KpiSkeleton() {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
      <div className="h-11 w-11 shrink-0 animate-pulse rounded-lg bg-zinc-200" />
      <div className="flex-1 space-y-1.5">
        <div className="h-2.5 w-12 animate-pulse rounded bg-zinc-200" />
        <div className="h-4 w-20 animate-pulse rounded bg-zinc-200" />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Main dashboard page
// ─────────────────────────────────────────────
export default function DashboardPage() {
  const [activeStrategyId, setActiveStrategyId] = useState<string>('aggressive');
  const [isConnected, setIsConnected] = useState(true);
  const [isTrading, setIsTrading] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState('All');
  const [showStopModal, setShowStopModal] = useState(false);
  const [elapsedTime, setElapsedTime] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  const [runningStartTime] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    d.setHours(d.getHours() - 5);
    d.setMinutes(d.getMinutes() - 23);
    return d;
  });

  // Elapsed timer — tick every second while trading
  useEffect(() => {
    if (!isTrading) return;
    const tick = () => {
      const diff = Date.now() - runningStartTime.getTime();
      setElapsedTime({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isTrading, runningStartTime]);

  // Loading skeleton
  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 1200);
    return () => clearTimeout(t);
  }, []);

  const strategy = STRATEGIES.find((s) => s.id === activeStrategyId) ?? null;

  const totalAsset = STRATEGIES.reduce(
    (sum, s) => sum + parseFloat(s.kpis.totalAsset.replace(/,/g, '')),
    0,
  );
  const totalDailyReturn = STRATEGIES.reduce(
    (sum, s) => sum + parseFloat(s.kpis.dailyReturn.replace(/[+,]/g, '')),
    0,
  );

  const handleStop = useCallback(() => {
    setIsTrading(false);
    setShowStopModal(false);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f8f6f0]">
      {/* ── Top bar ─────────────────────────────────────────── */}
      <div className="shrink-0 border-b border-zinc-200 bg-white">
        <div className="flex items-center justify-between gap-4 px-4 py-3 lg:px-6">
          {/* Left: running strategy info */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {isTrading && strategy ? (
              <>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#16a34a]/10">
                  <strategy.icon className={cn('h-4 w-4', strategy.color)} />
                </div>
                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-base font-semibold text-zinc-900">
                      {strategy.name}
                    </span>
                    <span className="shrink-0 rounded-full border border-[#16a34a]/20 bg-[#16a34a]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#16a34a]">
                      실행 중
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-zinc-500">
                    <Clock className="h-3 w-3" />
                    <span className="font-mono">
                      {pad(elapsedTime.hours)}:{pad(elapsedTime.minutes)}:{pad(elapsedTime.seconds)}
                    </span>
                    <span className="text-zinc-400">({elapsedTime.days}일)</span>
                    <span className="hidden sm:inline">동안 실행 중</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <FlaskConical className="h-5 w-5 shrink-0 text-zinc-400" />
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-zinc-500">전략 대기 중</span>
                  <span className="text-xs text-zinc-400">전략을 선택하고 시작하세요</span>
                </div>
              </>
            )}
          </div>

          {/* Right: market status + controls */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 sm:flex">
              <CheckCircle className="h-3.5 w-3.5 text-[#16a34a]" />
              <span className="text-xs font-medium text-zinc-700">시장 개장</span>
            </div>

            <div className="flex gap-2">
              {!isTrading ? (
                <button
                  disabled={!isConnected}
                  onClick={() => setIsTrading(true)}
                  className="flex h-8 items-center gap-1.5 rounded-md bg-[#16a34a] px-3 text-xs font-medium text-white transition-colors hover:bg-[#15803d] disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">시작</span>
                </button>
              ) : (
                <button
                  onClick={() => setIsTrading(false)}
                  className="flex h-8 items-center gap-1.5 rounded-md border border-amber-400/50 px-3 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-50"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">정지</span>
                </button>
              )}

              {/* Settings dropdown (simple) */}
              <div className="relative">
                <SettingsMenu isTrading={isTrading} onStop={() => setShowStopModal(true)} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Scrollable content ──────────────────────────────── */}
      <div className="relative flex-1 overflow-y-auto">
        {/* Not-connected overlay */}
        {!isConnected && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/70 backdrop-blur-sm">
            <div className="mx-4 flex max-w-sm flex-col items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xl">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
                <Link className="h-8 w-8 text-zinc-400" />
              </div>
              <div className="text-center">
                <h3 className="mb-2 text-lg font-bold text-zinc-900">
                  증권사 계좌 연동이 필요합니다
                </h3>
                <p className="text-sm text-zinc-500">
                  자동매매 기능을 사용하려면 먼저 증권사 계좌를 연동해주세요.
                </p>
              </div>
              <button
                onClick={() => setIsConnected(true)}
                className="w-full rounded-lg bg-[var(--color-oatmeal-brown)] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6b5f42]"
              >
                계좌 연동하러 가기
              </button>
            </div>
          </div>
        )}

        <div
          className={cn(
            'flex flex-col gap-6 p-5 lg:p-7',
            !isConnected && 'pointer-events-none blur-sm',
          )}
        >
          {/* ── Section 1: All strategies overview ───────────── */}
          <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 lg:px-5">
              <h2 className="text-base font-semibold text-zinc-900">전체 전략 현황</h2>
              <div className="flex items-center gap-3 text-sm text-zinc-500">
                <span className="font-mono">총 자산: ₩{formatKRW(totalAsset)}</span>
                <span
                  className="font-mono font-medium"
                  style={{ color: totalDailyReturn >= 0 ? PROFIT : LOSS }}
                >
                  오늘: {totalDailyReturn >= 0 ? '+' : ''}₩{formatKRW(Math.abs(totalDailyReturn))}
                </span>
              </div>
            </div>
            <div className="p-4 lg:p-5">
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-5">
                {STRATEGIES.map((s) => {
                  const Icon = s.icon;
                  const isActive = s.id === activeStrategyId;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setActiveStrategyId(s.id)}
                      className={cn(
                        'group flex flex-col gap-2.5 rounded-xl border p-4 text-left transition-all',
                        isActive
                          ? 'border-[var(--color-oatmeal-brown)]/40 bg-[var(--color-oatmeal-green)]/30 shadow-sm'
                          : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50',
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Icon
                            className={cn(
                              'h-5 w-5 transition-transform group-hover:scale-110',
                              s.color,
                            )}
                          />
                          <span
                            className={cn(
                              'rounded-full border px-1.5 py-0.5 text-[9px] font-medium',
                              STATUS_CONFIG[s.status].className,
                            )}
                          >
                            {STATUS_CONFIG[s.status].label}
                          </span>
                        </div>
                        {isActive && (
                          <ChevronRight className="h-3 w-3 text-[var(--color-oatmeal-brown)]" />
                        )}
                      </div>
                      <p className="truncate text-sm font-semibold text-zinc-800">{s.name}</p>
                      <div className="flex items-center justify-between gap-1 border-t border-zinc-100 pt-1.5">
                        <span className="font-mono text-xs text-zinc-500">
                          ₩{s.kpis.totalAsset}
                        </span>
                        <span
                          className="font-mono text-sm font-semibold"
                          style={{ color: s.kpis.returnPositive ? PROFIT : LOSS }}
                        >
                          {s.kpis.totalReturn}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ── Section 2: Selected strategy KPIs ────────────── */}
          <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-100 px-4 py-3 lg:px-5">
              {strategy ? (
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
                    <strategy.icon className={cn('h-5 w-5', strategy.color)} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-zinc-900">{strategy.name}</h3>
                      <span
                        className={cn(
                          'rounded-full border px-1.5 py-0.5 text-[9px] font-medium',
                          STATUS_CONFIG[strategy.status].className,
                        )}
                      >
                        {STATUS_CONFIG[strategy.status].label}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-500">{strategy.description}</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
                    <FlaskConical className="h-5 w-5 text-zinc-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-zinc-400">전략을 선택해주세요</h3>
                    <p className="text-[11px] text-zinc-400">
                      상단에서 전략을 선택하면 상세 정보가 표시됩니다
                    </p>
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 lg:p-5">
              {isLoading || !strategy ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {[...Array(5)].map((_, i) => (
                    <KpiSkeleton key={i} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {/* Total asset */}
                  <KpiCard
                    icon={<Wallet className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />}
                    iconBg="bg-[var(--color-oatmeal-brown)]/10"
                    label="총 자산"
                    value={`₩${strategy.kpis.totalAsset}`}
                  />
                  {/* Daily return */}
                  <KpiCard
                    icon={
                      strategy.kpis.dailyReturnPercent >= 0 ? (
                        <TrendingUp className="h-4 w-4" style={{ color: PROFIT }} />
                      ) : (
                        <TrendingDown className="h-4 w-4" style={{ color: LOSS }} />
                      )
                    }
                    iconBg={
                      strategy.kpis.dailyReturnPercent >= 0 ? 'bg-[#16a34a]/10' : 'bg-[#dc2626]/10'
                    }
                    label="당일 수익"
                    value={`${strategy.kpis.dailyReturn} (${strategy.kpis.dailyReturnPercent >= 0 ? '+' : ''}${strategy.kpis.dailyReturnPercent}%)`}
                    valueColor={strategy.kpis.dailyReturnPercent >= 0 ? PROFIT : LOSS}
                  />
                  {/* Cumulative return */}
                  <KpiCard
                    icon={
                      strategy.kpis.returnPositive ? (
                        <TrendingUp className="h-4 w-4" style={{ color: PROFIT }} />
                      ) : (
                        <TrendingDown className="h-4 w-4" style={{ color: LOSS }} />
                      )
                    }
                    iconBg={strategy.kpis.returnPositive ? 'bg-[#16a34a]/10' : 'bg-[#dc2626]/10'}
                    label="누적 수익률"
                    value={strategy.kpis.totalReturn}
                    valueColor={strategy.kpis.returnPositive ? PROFIT : LOSS}
                  />
                  {/* MDD */}
                  <KpiCard
                    icon={<TrendingDown className="h-4 w-4" style={{ color: LOSS }} />}
                    iconBg="bg-[#dc2626]/10"
                    label="최대낙폭"
                    value={strategy.kpis.mdd}
                    valueColor={LOSS}
                  />
                  {/* Win rate */}
                  <KpiCard
                    icon={<Activity className="h-4 w-4 text-[var(--color-oatmeal-brown)]" />}
                    iconBg="bg-[var(--color-oatmeal-brown)]/10"
                    label="승률"
                    value={strategy.kpis.winRate}
                  />
                </div>
              )}
            </div>
          </section>

          {/* ── Section 3+4: 2×2 통합 그리드 (경계선 정렬) ────── */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* [Row 1, Col 1] Holdings table */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">보유 종목</h3>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600">
                  {strategy?.holdings.length ?? 0}종목
                </span>
              </div>
              {strategy ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-zinc-100">
                        <th className="px-5 py-3 text-left text-xs font-semibold text-zinc-500 lg:px-6">
                          종목
                        </th>
                        <th className="px-2 py-3 text-right text-xs font-semibold text-zinc-500">
                          수량
                        </th>
                        <th className="px-2 py-3 text-right text-xs font-semibold text-zinc-500">
                          현재가
                        </th>
                        <th className="px-5 py-3 text-right text-xs font-semibold text-zinc-500 lg:px-6">
                          손익률
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {strategy.holdings.map((h) => (
                        <tr
                          key={h.code}
                          className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50"
                        >
                          <td className="px-5 py-3.5 lg:px-6">
                            <p className="text-sm font-medium text-zinc-900">{h.name}</p>
                            <p className="font-mono text-[10px] text-zinc-400">{h.code}</p>
                          </td>
                          <td className="px-2 py-3.5 text-right font-mono text-sm text-zinc-700">
                            {h.qty}
                          </td>
                          <td className="px-2 py-3.5 text-right font-mono text-sm text-zinc-700">
                            ₩{h.currentPrice.toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 text-right lg:px-6">
                            <span
                              className="inline-flex items-center gap-0.5 font-mono text-sm font-semibold"
                              style={{ color: h.pnl >= 0 ? PROFIT : LOSS }}
                            >
                              {h.pnl >= 0 ? (
                                <ArrowUpRight className="h-3 w-3" />
                              ) : (
                                <ArrowDownRight className="h-3 w-3" />
                              )}
                              {h.pnl >= 0 ? '+' : ''}
                              {h.pnl.toFixed(2)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center">
                  <p className="text-sm text-zinc-400">전략을 선택하면 보유 종목이 표시됩니다</p>
                </div>
              )}
            </section>

            {/* [Row 1, Col 2] Recent trades */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">최근 거래</h3>
              </div>
              <div className="p-5 lg:p-6">
                {strategy ? (
                  <div className="flex flex-col gap-3">
                    {strategy.recentTrades.slice(0, 4).map((trade, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-3.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full"
                            style={{
                              background: trade.type === 'BUY' ? '#16a34a18' : '#dc262618',
                            }}
                          >
                            {trade.type === 'BUY' ? (
                              <ArrowDownRight className="h-3.5 w-3.5" style={{ color: PROFIT }} />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" style={{ color: LOSS }} />
                            )}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-zinc-900">{trade.stock}</p>
                            <p className="text-xs text-zinc-500">
                              ₩{trade.price.toLocaleString()} × {trade.qty}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {trade.pnl !== undefined ? (
                            <span
                              className="font-mono text-sm font-bold"
                              style={{ color: trade.pnl >= 0 ? PROFIT : LOSS }}
                            >
                              {trade.pnl >= 0 ? '+' : ''}
                              {trade.pnl.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-zinc-400">{trade.time}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center">
                    <p className="text-sm text-zinc-400">전략을 선택하면 최근 거래가 표시됩니다</p>
                  </div>
                )}
              </div>
            </section>

            {/* [Row 2, Col 1] Equity curve – flex-col so chart fills card */}
            <section className="flex flex-col rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">자산 추이</h3>
                <div className="flex gap-1">
                  {['1D', '1W', '1M', 'All'].map((tf) => (
                    <button
                      key={tf}
                      onClick={() => setChartTimeframe(tf)}
                      className={cn(
                        'h-6 rounded px-2 text-[10px] font-medium transition-colors',
                        chartTimeframe === tf
                          ? 'bg-[var(--color-oatmeal-green)] text-[var(--color-oatmeal-brown)]'
                          : 'text-zinc-500 hover:bg-zinc-100',
                      )}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>
              {/* flex-1 + min-h-0 so recharts ResponsiveContainer gets a real pixel height */}
              <div className="min-h-0 flex-1 p-5 lg:p-6">
                <div className="h-full min-h-[220px]">
                  {strategy ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={strategy.equityData}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id={`grad-${strategy.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop
                              offset="5%"
                              stopColor={strategy.kpis.returnPositive ? PROFIT : LOSS}
                              stopOpacity={0.2}
                            />
                            <stop
                              offset="95%"
                              stopColor={strategy.kpis.returnPositive ? PROFIT : LOSS}
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10, fill: '#a1a1aa' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: '#a1a1aa' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v: number) => `${(v / 1000000).toFixed(1)}M`}
                        />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke={strategy.kpis.returnPositive ? PROFIT : LOSS}
                          strokeWidth={2}
                          fill={`url(#grad-${strategy.id})`}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <p className="text-xs text-zinc-400">전략을 선택하면 차트가 표시됩니다</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* [Row 2, Col 2] Log + Config – same grid cell, stacked */}
            <div className="flex flex-col gap-5">
              {/* Execution log */}
              <section className="flex flex-1 flex-col rounded-2xl border border-zinc-200 bg-white shadow-sm">
                <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                  <h3 className="text-base font-semibold text-zinc-900">실행 로그</h3>
                  {isTrading && (
                    <Zap className="h-3.5 w-3.5 animate-pulse text-[var(--color-oatmeal-brown)]" />
                  )}
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {!strategy || !isTrading ? (
                    <div className="flex h-full min-h-[160px] flex-col items-center justify-center px-4 text-center">
                      <Info className="mb-2 h-6 w-6 text-zinc-300" />
                      <p className="text-[11px] leading-relaxed text-zinc-400">
                        자동매매 시작 시<br />
                        실시간 로그 표시
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col px-5 pt-1 pb-4 lg:px-6">
                      {strategy.logs.slice(0, 5).map((log, i) => {
                        const cfg = LOG_CONFIG[log.type];
                        const Icon = cfg.icon;
                        return (
                          <div
                            key={i}
                            className="flex gap-2.5 border-b border-zinc-50 py-2.5 last:border-0"
                          >
                            <div
                              className={cn(
                                'flex h-5 w-5 shrink-0 items-center justify-center rounded border',
                                cfg.className,
                              )}
                            >
                              <Icon className="h-2.5 w-2.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="font-mono text-[11px] text-zinc-400">
                                {log.time}
                              </span>
                              <p className="truncate text-xs leading-snug text-zinc-600">
                                {log.msg}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>

              {/* Strategy config */}
              <section className="shrink-0 rounded-2xl border border-zinc-200 bg-white shadow-sm">
                <div className="border-b border-zinc-100 px-5 py-4 lg:px-6">
                  <h3 className="text-base font-semibold text-zinc-900">전략 설정</h3>
                </div>
                <div className="flex flex-col px-5 py-4 lg:px-6">
                  {strategy ? (
                    <>
                      <ConfigRow label="레버리지" value={strategy.config.maxLeverage} />
                      <div className="my-1.5 border-t border-zinc-100" />
                      <ConfigRow label="리밸런싱" value={strategy.config.rebalancePeriod} />
                      <div className="my-1.5 border-t border-zinc-100" />
                      <ConfigRow label="목표 변동성" value={strategy.config.targetVolatility} />
                    </>
                  ) : (
                    <p className="py-3 text-center text-xs text-zinc-400">전략 선택 필요</p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>

      {/* ── Stop modal ───────────────────────────────────────── */}
      {showStopModal && <StopModal onClose={() => setShowStopModal(false)} onStop={handleStop} />}
    </div>
  );
}

// ─────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────

function KpiCard({
  icon,
  iconBg,
  label,
  value,
  valueColor,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconBg)}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-500">{label}</p>
        <p
          className="truncate font-mono text-base font-bold text-zinc-900"
          style={valueColor ? { color: valueColor } : undefined}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-[10px] text-zinc-500">{label}</span>
      <span className="font-mono text-sm font-bold text-zinc-800">{value}</span>
    </div>
  );
}

function SettingsMenu({ isTrading, onStop }: { isTrading: boolean; onStop: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((p) => !p)}
        className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
      >
        <Settings className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute top-10 right-0 z-20 w-48 rounded-xl border border-zinc-200 bg-white py-1 shadow-xl">
            <button
              disabled={isTrading}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-40"
              onClick={() => setOpen(false)}
            >
              <FlaskConical className="h-4 w-4" />
              <span>전략 변경</span>
              {isTrading && <span className="ml-auto text-[10px] text-zinc-400">정지 후 변경</span>}
            </button>
            <button
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-50"
              onClick={() => setOpen(false)}
            >
              <RefreshCcw className="h-4 w-4" />
              <span>새로고침</span>
            </button>
            <button
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-50"
              onClick={() => setOpen(false)}
            >
              <ExternalLink className="h-4 w-4" />
              <span>상세 설정</span>
            </button>
            <div className="my-1 border-t border-zinc-100" />
            <button
              disabled={!isTrading}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#dc2626] transition-colors hover:bg-[#dc2626]/5 disabled:opacity-40"
              onClick={() => {
                onStop();
                setOpen(false);
              }}
            >
              <OctagonX className="h-4 w-4" />
              <span>전체 중단</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function StopModal({ onClose, onStop }: { onClose: () => void; onStop: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-md rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <OctagonX className="h-5 w-5 text-[#dc2626]" />
            <h3 className="text-base font-bold text-zinc-900">자동매매 전체 중단</h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4">
          <p className="mb-4 text-sm text-zinc-500">자동매매를 중단하는 방식을 선택해주세요.</p>
          <div className="flex flex-col gap-3">
            <button
              onClick={onStop}
              className="flex flex-col gap-2 rounded-xl border-2 border-[#dc2626]/30 bg-[#dc2626]/5 p-4 text-left transition-all hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#dc2626]/15">
                  <AlertTriangle className="h-4 w-4 text-[#dc2626]" />
                </div>
                <span className="font-semibold text-[#dc2626]">모든 종목 시장가 매도</span>
              </div>
              <p className="pl-10 text-xs text-zinc-500">즉시 모든 종목을 매도하고 종료합니다.</p>
            </button>

            <button
              onClick={onStop}
              className="flex flex-col gap-2 rounded-xl border-2 border-[#16a34a]/30 bg-[#16a34a]/5 p-4 text-left transition-all hover:border-[#16a34a]/50 hover:bg-[#16a34a]/10"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#16a34a]/15">
                  <CheckCircle className="h-4 w-4 text-[#16a34a]" />
                </div>
                <span className="font-semibold text-[#16a34a]">순차적 청산</span>
              </div>
              <p className="pl-10 text-xs text-zinc-500">매도 로직에 따라 안정적으로 종료합니다.</p>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-zinc-100 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
