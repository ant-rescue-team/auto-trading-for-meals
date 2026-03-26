'use client';

/**
 * ExecutionLogModal
 *
 * 터미널 스타일의 실시간 실행 로그 뷰어입니다.
 *
 * TODO: 백엔드에서 자동매매 실행 로그 SSE 또는 WebSocket 엔드포인트가 구현되면
 *       아래 mock 시뮬레이션 useEffect를 실제 스트림 연결로 교체하세요.
 *       예시: GET /api/trading/logs/stream?strategyId=<id>  (SSE, text/event-stream)
 *            WS  /ws/trading/logs?strategyId=<id>          (WebSocket)
 */

import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { StrategyDef, TerminalLog, LogLevel } from '../types';
import { useExecutionLogs } from '../hooks/useExecutionLogs';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

// ── 터미널 색상 설정 ──────────────────────────────────────────
const LEVEL_COLOR: Record<LogLevel, string> = {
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

// ── 초기 로그 (오늘 장 시작 시점의 기록) ─────────────────────
const INITIAL_LOGS: TerminalLog[] = [
  { time: '09:00:01', level: 'INFO', category: 'INIT', msg: '전략 서버 연결 완료' },
  {
    time: '09:00:02',
    level: 'INFO',
    category: 'INIT',
    msg: '계좌 정보 로드 — 예수금 2,500,000원 확인',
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
    msg: 'KIS API 주문 전송 — 주문번호 #20240314-0042',
  },
  {
    time: '14:32:20',
    level: 'INFO',
    category: 'EXEC',
    msg: '체결 완료 — 삼성전자 78,500원 × 15주 = 1,177,500원',
  },
  {
    time: '14:32:20',
    level: 'INFO',
    category: 'SYS',
    msg: '포트폴리오 업데이트 — 삼성전자 비중 28.5% → 32.1%',
  },
];

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

interface ExecutionLogModalProps {
  strategy: StrategyDef | null;
  isTrading: boolean;
  onClose: () => void;
}

export function ExecutionLogModal({ strategy, isTrading, onClose }: ExecutionLogModalProps) {
  const [filter, setFilter] = useState<'ALL' | LogLevel>('ALL');
  const bottomRef = useRef<HTMLDivElement>(null);

  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';

  const { data: realLogs = [], isFetching } = useExecutionLogs(
    tradingMode,
    strategy ? Number(strategy.id) : undefined,
    isTrading,
  );

  // 초기 더미 로그 + 실제 데이터 조합 (실제 데이터가 없으면 초기 로그 노출)
  const logs = realLogs.length > 0 ? realLogs : INITIAL_LOGS;

  // 새 로그 추가 시 자동 스크롤
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const filtered = filter === 'ALL' ? logs : logs.filter((l) => l.level === filter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 shadow-2xl"
        style={{ height: 'min(620px, 85vh)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 창 타이틀바 (페이지 테마) */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-zinc-900">
              실행 로그 — {strategy?.name ?? '전략 미선택'}
            </span>
          </div>
          <button onClick={onClose} className="text-zinc-400 transition-colors hover:text-zinc-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden bg-zinc-50 p-4">
          {/* Windows CMD 터미널 컨테이너 */}
          <div className="flex flex-1 flex-col overflow-hidden rounded-md border border-zinc-800 bg-black font-mono text-sm text-zinc-300 shadow-inner">
            {/* 상태 + 필터 바 */}
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-800/50 bg-[#0d1117] px-4 py-2">
              <div className="flex items-center gap-2">
                <div
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isTrading ? 'animate-pulse bg-green-400' : 'bg-zinc-600',
                  )}
                />
                <span className="text-[10px] text-zinc-500">
                  {isTrading
                    ? 'LIVE STREAMING — 실시간 마켓 트래킹 서버 연동 중'
                    : 'OFFLINE — 스냅샷 표시 중'}
                </span>
              </div>
              <div className="flex gap-0.5">
                {(['ALL', 'INFO', 'WARN', 'ERROR'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={cn(
                      'rounded px-2 py-0.5 text-[10px] transition-colors',
                      filter === f
                        ? 'bg-zinc-700 text-zinc-200'
                        : 'text-zinc-600 hover:text-zinc-400',
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* 로그 출력 */}
            <div className="flex-1 space-y-0.5 overflow-y-auto bg-[#0c0c0c] p-4">
              {filtered.length === 0 ? (
                <p className="mt-8 text-center text-xs text-zinc-600">로그 없음</p>
              ) : (
                filtered.map((log, i) => (
                  <div key={i} className="flex gap-2 text-xs leading-5">
                    <span className="w-[52px] shrink-0 text-zinc-500">{log.time}</span>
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
                    <span className="break-all">{log.msg}</span>
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            {/* 터미널 프롬프트 */}
            <div className="flex shrink-0 items-center gap-2 border-t border-zinc-900 bg-[#0c0c0c] px-4 py-2">
              <span className="text-zinc-400">C:\ATM\Strategy{'>'}</span>
              <span className="text-xs text-zinc-500">
                {isTrading
                  ? `리얼타임 시스템 로그 조회 중 — ${filtered.length}건 수집됨`
                  : '자동매매가 시작되면 실시간 시스템 로그가 연동됩니다.'}
              </span>
              {isFetching && (
                <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-zinc-400" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
