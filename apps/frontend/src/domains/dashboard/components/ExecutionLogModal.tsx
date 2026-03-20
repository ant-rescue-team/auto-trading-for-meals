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
    msg: 'KIS API 주문 전송 — 주문번호 #20240314-0042',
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
    msg: '포트폴리오 업데이트 — 삼성전자 비중 28.5% → 32.1%',
  },
];

// ── 실시간 로그 풀 (mock 시뮬레이션용) ───────────────────────
// TODO: 백엔드 SSE/WS 연동 시 이 배열 및 아래 useEffect를 제거하세요.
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

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(' ');
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

interface ExecutionLogModalProps {
  strategy: StrategyDef | null;
  isTrading: boolean;
  onClose: () => void;
}

export function ExecutionLogModal({ strategy, isTrading, onClose }: ExecutionLogModalProps) {
  const [filter, setFilter] = useState<'ALL' | LogLevel>('ALL');
  const [logs, setLogs] = useState<TerminalLog[]>([...INITIAL_LOGS]);
  const bottomRef = useRef<HTMLDivElement>(null);

  // 새 로그 추가 시 자동 스크롤
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // TODO: 백엔드 자동매매 로그 SSE 스트림 연결로 교체
  //   예시: const es = new EventSource(`/api/trading/logs/stream?strategyId=${strategy?.id}`);
  //         es.onmessage = (e) => setLogs(prev => [...prev, JSON.parse(e.data)]);
  //         return () => es.close();
  useEffect(() => {
    if (!isTrading) return;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleNext = () => {
      const delay = 2000 + Math.random() * 4000;
      timeoutId = setTimeout(() => {
        const template = REALTIME_LOG_POOL[Math.floor(Math.random() * REALTIME_LOG_POOL.length)];
        const now = new Date();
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
              {isTrading ? 'LIVE · MOCK MODE — 백엔드 SSE 연동 준비 중' : 'OFFLINE'}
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
              ? `실시간 로그 스트림 수신 중 — ${filtered.length}개 항목`
              : '자동매매 시작 시 로그 스트림이 연결됩니다'}
          </span>
          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-zinc-600" />
        </div>
      </div>
    </div>
  );
}
