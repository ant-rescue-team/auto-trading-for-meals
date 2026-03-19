'use client';

/**
 * useTradingControl
 *
 * 자동매매 라이프사이클 상태머신입니다.
 *
 *   idle ──start──▶ running ──pause──▶ paused
 *     ▲               │                  │
 *     │               │ stop             │ resume
 *     │               ▼                  ▼
 *     └──────────── idle ◀────────── running
 *
 * TODO: 백엔드에서 라이브 트레이딩 API가 구현되면 아래 주석 부분을 활성화하세요.
 *       POST /api/trading/start    { strategyId: string }
 *       POST /api/trading/pause
 *       POST /api/trading/resume
 *       POST /api/trading/stop     { type: 'market' | 'sequential' }
 */

import { useState, useCallback } from 'react';

export type TradingStatus = 'idle' | 'running' | 'paused' | 'stopping';
export type StopType = 'market' | 'sequential';

export interface TradingControl {
  status: TradingStatus;
  /** 매매 신호가 활성화된 상태 (running) */
  isRunning: boolean;
  /** 포지션을 유지한 채 신호만 중단된 상태 (paused) */
  isPaused: boolean;
  /** 실행 중이거나 일시정지 상태 (running | paused) */
  isActive: boolean;
  /** 자동매매 시작 시각 (idle 이면 null) */
  startedAt: Date | null;
  start: (strategyId: string) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: (type: StopType) => Promise<void>;
}

export function useTradingControl(
  /** 개발/테스트용 초기 상태 (기본값: 'idle') */
  initialStatus: TradingStatus = 'idle',
): TradingControl {
  const [status, setStatus] = useState<TradingStatus>(initialStatus);
  const [startedAt, setStartedAt] = useState<Date | null>(
    initialStatus !== 'idle' ? new Date() : null,
  );

  const start = useCallback(async (strategyId: string) => {
    // TODO: await apiClient.post('/api/trading/start', { strategyId });
    setStatus('running');
    setStartedAt(new Date());
  }, []);

  const pause = useCallback(async () => {
    // TODO: await apiClient.post('/api/trading/pause');
    setStatus('paused');
  }, []);

  const resume = useCallback(async () => {
    // TODO: await apiClient.post('/api/trading/resume');
    setStatus('running');
  }, []);

  const stop = useCallback(async (type: StopType) => {
    setStatus('stopping');
    // TODO: await apiClient.post('/api/trading/stop', { type });
    //       type: 'market'     → 즉시 시장가 전량 매도
    //             'sequential' → 전략 매도 로직에 따라 순차 청산
    setStatus('idle');
    setStartedAt(null);
  }, []);

  return {
    status,
    isRunning: status === 'running',
    isPaused: status === 'paused',
    isActive: status === 'running' || status === 'paused',
    startedAt,
    start,
    pause,
    resume,
    stop,
  };
}
