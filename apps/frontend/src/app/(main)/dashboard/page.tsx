'use client';

import { StrategyOverview } from '@/domains/dashboard/components/StrategyOverview';
import { DashboardTopBar } from '@/domains/dashboard/components/DashboardTopBar';
import { useDashboard } from '@/domains/dashboard/hooks/useDashboard';
import React, { useState, useRef } from 'react';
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
  AlertTriangle,
  FlaskConical,
  Swords,
  ShieldCheck,
  Layers,
  Wand2,
  Star,
  CheckCircle,
  Link,
  OctagonX,
  X,
  Terminal,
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

// -----------------------------------------------------------------
// Terminal log types & mock data (WebSocket 연동 전 목 데이터)
// -----------------------------------------------------------------
type LogLevel = 'INFO' | 'WARN' | 'ERROR';
type LogCategory =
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
interface TerminalLog {
  time: string;
  level: LogLevel;
  category: LogCategory;
  msg: string;
}

const TERMINAL_MOCK_LOGS: TerminalLog[] = [
  { time: '09:00:01', level: 'INFO', category: 'INIT', msg: '전략 서버 연결 완료' },
  {
    time: '09:00:02',
    level: 'INFO',
    category: 'INIT',
    msg: '계좌 정보 로드 — 예수금 ₩2,500,000 확인',
  },
  {
    time: '09:00:05',
    level: 'INFO',
    category: 'INIT',
    msg: '전략 파라미터: maxLeverage=1.5x, rebalance=Daily',
  },
  { time: '09:00:10', level: 'INFO', category: 'SYS', msg: '장 개시 대기 중 (09:00 KST)' },
  { time: '09:01:00', level: 'INFO', category: 'MARKET', msg: 'KOSPI 개장 2,548.32pt (+0.31%)' },
  { time: '09:01:00', level: 'INFO', category: 'MARKET', msg: 'KOSDAQ 개장 752.80pt (+0.12%)' },
  { time: '09:05:30', level: 'INFO', category: 'SCAN', msg: '전략 종목 풀 스캔 시작 (32종목)' },
  {
    time: '09:05:45',
    level: 'INFO',
    category: 'FILTER',
    msg: '필터 통과: 삼성전자 (005930) — RSI 55.2, 거래량 4.2M',
  },
  {
    time: '09:05:45',
    level: 'WARN',
    category: 'FILTER',
    msg: '필터 차단: LG화학 (051910) — RSI 78.2 > 임계값 70.0 (과매수)',
  },
  {
    time: '09:05:46',
    level: 'INFO',
    category: 'FILTER',
    msg: '필터 통과: SK하이닉스 (000660) — 모멘텀 +2.3%, 거래량 충족',
  },
  {
    time: '09:05:46',
    level: 'WARN',
    category: 'FILTER',
    msg: '필터 차단: 카카오 (035720) — 거래량 부족 (0.3M < 임계값 0.5M)',
  },
  {
    time: '09:05:50',
    level: 'INFO',
    category: 'SCAN',
    msg: '스캔 완료 — 32종목 중 2종목 조건 충족',
  },
  {
    time: '12:50:00',
    level: 'INFO',
    category: 'MARKET',
    msg: 'KOSPI 중간 점검 2,562.10pt (+0.85%) — 상승 추세 지속',
  },
  { time: '13:00:00', level: 'INFO', category: 'REBAL', msg: 'Daily 리밸런싱 스캔 실행' },
  {
    time: '13:00:05',
    level: 'INFO',
    category: 'REBAL',
    msg: '리밸런싱 불필요 — 현재 비중 목표 범위 내',
  },
  { time: '13:30:00', level: 'INFO', category: 'SCAN', msg: '오후 스캔 완료 (32종목 검토)' },
  {
    time: '13:45:20',
    level: 'WARN',
    category: 'RISK',
    msg: '현대차 RSI 72.1 — 과매수 접근, 포지션 모니터링 강화',
  },
  {
    time: '14:10:45',
    level: 'WARN',
    category: 'FILTER',
    msg: '필터 차단: LG화학 RSI 76.5 — 연속 차단 (오전 포함 2회)',
  },
  {
    time: '14:15:02',
    level: 'INFO',
    category: 'SIGNAL',
    msg: 'SK하이닉스 모멘텀 지속 확인 — 보유 포지션 유지',
  },
  {
    time: '14:32:10',
    level: 'INFO',
    category: 'SIGNAL',
    msg: '삼성전자 골든크로스 감지 — MA5(78,200) > MA20(77,800) 교차',
  },
  {
    time: '14:32:11',
    level: 'INFO',
    category: 'FILTER',
    msg: '필터 통과: 삼성전자 거래량 4.2M > 임계값 1.0M',
  },
  {
    time: '14:32:12',
    level: 'INFO',
    category: 'FILTER',
    msg: '필터 통과: 삼성전자 RSI 58.4 (범위 30~70 내)',
  },
  {
    time: '14:32:13',
    level: 'INFO',
    category: 'ORDER',
    msg: '매수 주문 생성 — 삼성전자 15주 시장가',
  },
  {
    time: '14:32:14',
    level: 'INFO',
    category: 'ORDER',
    msg: 'KIS API 주문 전송 ��� ��문번호 #20240314-0042',
  },
  {
    time: '14:32:20',
    level: 'INFO',
    category: 'EXEC',
    msg: '체결 완료 — 삼성전자 78,500원 × 15주 = ₩1,177,500',
  },
  {
    time: '14:32:20',
    level: 'INFO',
    category: 'SYS',
    msg: '포트폴리오 ��데이트 — 삼성전자 비중 28.5% → 32.1%',
  },
];

const REALTIME_LOG_POOL: TerminalLog[] = [
  { time: '', level: 'INFO', category: 'SCAN', msg: '전략 종목 실시간 스캔 실행 중...' },
  {
    time: '',
    level: 'INFO',
    category: 'MARKET',
    msg: 'KOSPI 실시간 업데이트 — 상승 추세 지속 확인',
  },
  { time: '', level: 'INFO', category: 'SIGNAL', msg: '삼성전자 모멘텀 신호 지속 — 포지션 유지' },
  {
    time: '',
    level: 'WARN',
    category: 'RISK',
    msg: 'POSCO홀딩스 변동성 증가 감지 — 모니터링 강화',
  },
  { time: '', level: 'INFO', category: 'SYS', msg: '30초 주기 갱신 완료 — 다음 스캔 대기' },
  { time: '', level: 'WARN', category: 'FILTER', msg: '셀트리온 거래량 부족 — 필터 차단' },
  {
    time: '',
    level: 'INFO',
    category: 'REBAL',
    msg: '리밸런싱 체크 완료 — 조건 미충족, 다음 스캔 대기',
  },
  {
    time: '',
    level: 'INFO',
    category: 'SIGNAL',
    msg: 'SK하이닉스 볼린저밴드 상단 돌파 — 추가 매수 검토 중',
  },
  { time: '', level: 'ERROR', category: 'SYS', msg: 'KIS API 응답 지연 (2.3s) — 재시도 중...' },
];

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
  const {
    activeStrategyId,
    isConnected,
    isTrading,
    isPaused,
    isLoading,
    chartTimeframe,
    showStopModal,
    elapsedTime,
    setActiveStrategyId,
    setIsConnected,
    setChartTimeframe,
    setShowStopModal,
    onStart,
    onPause,
    onResume,
    handleStop,
  } = useDashboard();

  const [showLogModal, setShowLogModal] = useState(false);

  // page.tsx에 남아있는 인라인 mock 데이터 기준으로 strategy 계산
  // (전체 리팩토링 시 useDashboard().strategy 로 대체 예정)
  const strategy = STRATEGIES.find((s) => s.id === activeStrategyId) ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f8f6f0]">
      {/* ── Top bar ─────────────────────────────────────────── */}
      <DashboardTopBar
        strategy={strategy}
        isConnected={isConnected}
        isTrading={isTrading}
        isPaused={isPaused}
        elapsedTime={elapsedTime}
        onStart={onStart}
        onPause={onPause}
        onResume={onResume}
        onStop={() => setShowStopModal(true)}
      />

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
          <StrategyOverview
            strategies={STRATEGIES}
            activeStrategyId={activeStrategyId}
            onSelect={setActiveStrategyId}
          />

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
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">최근 거래</h3>
                <button
                  onClick={() => setShowLogModal(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-zinc-100"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  실행 로그
                </button>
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

            {/* [Row 2, Col 1] 자산 추이 */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-5 py-4 lg:px-6">
                <h3 className="text-base font-semibold text-zinc-900">자산 추이</h3>
                <div className="flex gap-1">
                  {['1D', '1W', '1M', 'All'].map((tf) => (
                    <button
                      key={tf}
                      onClick={() => setChartTimeframe(tf as '1D' | '1W' | '1M' | 'All')}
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
              <div className="p-5 lg:p-6">
                <div className="h-[220px]">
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

            {/* [Row 2, Col 2] 전략 설정 */}
            <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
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

      {/* ── Stop modal ───────────────────────────────────────── */}
      {showStopModal && <StopModal onClose={() => setShowStopModal(false)} onStop={handleStop} />}

      {/* ── Execution log terminal modal ─────────────────────── */}
      {showLogModal && (
        <ExecutionLogModal
          strategy={strategy}
          isTrading={isTrading}
          onClose={() => setShowLogModal(false)}
        />
      )}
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

// -----------------------------------------------------------------
// ExecutionLogModal — terminal-style real-time log viewer
// (WebSocket 연동 준비 전: REALTIME_LOG_POOL에서 무작위 주입으로 시뮬레이션)
// -----------------------------------------------------------------
const LEVEL_COLOR: Record<string, string> = {
  INFO: 'text-[#4ade80]',
  WARN: 'text-[#facc15]',
  ERROR: 'text-[#f87171]',
};
const CAT_COLOR: Record<string, string> = {
  SIGNAL: 'text-[#60a5fa]',
  FILTER: 'text-[#c084fc]',
  ORDER: 'text-[#fb923c]',
  EXEC: 'text-[#34d399]',
  SCAN: 'text-[#94a3b8]',
  RISK: 'text-[#f87171]',
  REBAL: 'text-[#a78bfa]',
  MARKET: 'text-[#67e8f9]',
  INIT: 'text-[#6b7280]',
  SYS: 'text-[#6b7280]',
};

function ExecutionLogModal({
  strategy,
  isTrading,
  onClose,
}: {
  strategy: StrategyDef | null;
  isTrading: boolean;
  onClose: () => void;
}) {
  const [filter, setFilter] = React.useState<'ALL' | LogLevel>('ALL');
  const [logs, setLogs] = React.useState<TerminalLog[]>([...TERMINAL_MOCK_LOGS]);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom whenever logs change
  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Simulate real-time log injection
  // TODO: replace with WebSocket connection once backend implements
  //   ws://<host>/ws/strategy/logs?strategyId=<id>
  React.useEffect(() => {
    if (!isTrading) return;
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleNext = () => {
      const delay = 2000 + Math.random() * 4000;
      timeoutId = setTimeout(() => {
        const pool = REALTIME_LOG_POOL;
        const template = pool[Math.floor(Math.random() * pool.length)];
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        setLogs((prev) => [...prev, { ...template, time: timeStr }]);
        scheduleNext();
      }, delay);
    };
    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, [isTrading]);

  const filtered = filter === 'ALL' ? logs : logs.filter((l) => l.level === filter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-3xl flex-col overflow-hidden rounded-xl shadow-2xl"
        style={{ height: 'min(620px, 85vh)', background: '#0d1117', border: '1px solid #30363d' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 터미널 타이틀바 */}
        <div
          className="flex shrink-0 items-center justify-between px-4 py-3"
          style={{ background: '#161b22', borderBottom: '1px solid #30363d' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              <button
                onClick={onClose}
                className="h-3 w-3 rounded-full bg-[#ff5f57] transition-opacity hover:opacity-80"
              />
              <div className="h-3 w-3 rounded-full bg-[#febc2e]" />
              <div className="h-3 w-3 rounded-full bg-[#28c840]" />
            </div>
            <span className="font-mono text-xs text-zinc-400">
              실행 로그 — {strategy?.name ?? '전략 미선택'}
            </span>
          </div>
          <button onClick={onClose} className="text-zinc-600 transition-colors hover:text-zinc-400">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 상태 + 필터 바 */}
        <div
          className="flex shrink-0 items-center justify-between px-4 py-2"
          style={{ background: '#0d1117', borderBottom: '1px solid #21262d' }}
        >
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isTrading ? 'animate-pulse bg-green-400' : 'bg-zinc-600',
              )}
            />
            <span className="font-mono text-[10px] text-zinc-500">
              {isTrading ? 'LIVE · MOCK MODE (WebSocket 준비 중)' : 'OFFLINE'}
            </span>
          </div>
          <div className="flex gap-0.5">
            {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  'rounded px-2 py-0.5 font-mono text-[10px] transition-colors',
                  filter === f ? 'bg-zinc-700 text-zinc-200' : 'text-zinc-600 hover:text-zinc-400',
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* 로그 출력 */}
        <div className="flex-1 space-y-0.5 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <p className="mt-8 text-center font-mono text-xs text-zinc-600">로그 없음</p>
          ) : (
            filtered.map((log, i) => (
              <div key={i} className="flex gap-2 font-mono text-xs leading-5">
                <span className="w-[52px] shrink-0 text-zinc-600">{log.time}</span>
                <span
                  className={cn(
                    'w-[38px] shrink-0 font-semibold',
                    LEVEL_COLOR[log.level] ?? 'text-zinc-400',
                  )}
                >
                  {log.level}
                </span>
                <span
                  className={cn(
                    'w-[54px] shrink-0 text-right text-[11px]',
                    CAT_COLOR[log.category] ?? 'text-zinc-500',
                  )}
                >
                  [{log.category}]
                </span>
                <span className="break-all text-zinc-300">{log.msg}</span>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* 터미널 프롬프트 */}
        <div
          className="flex shrink-0 items-center gap-2 px-4 py-2.5"
          style={{ borderTop: '1px solid #21262d' }}
        >
          <span className="font-mono text-xs text-[#4ade80]">$</span>
          <span className="font-mono text-xs text-zinc-600">
            {isTrading
              ? '실시간 로그 스트림 수신 중 — 대기자 수: {filtered.length}'
              : '자동매매 시작 시 로그 스트림이 연결됩니다'}
          </span>
          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-zinc-600" />
        </div>
      </div>
    </div>
  );
}
