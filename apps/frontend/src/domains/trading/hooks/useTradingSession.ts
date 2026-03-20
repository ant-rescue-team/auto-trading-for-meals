'use client';

/**
 * useTradingSession
 *
 * 자동매매 세션을 백엔드 API와 연동하는 훅입니다.
 * useTradingControl (프론트 상태머신)을 백엔드 API와 연결합니다.
 *
 * 사용 흐름:
 *   start(strategyId, tradingMode)  → POST /api/trading/start
 *   pause(strategyId)               → POST /api/trading/{strategyId}/pause
 *   resume(strategyId)              → POST /api/trading/{strategyId}/resume
 *   stop(strategyId, stopType)      → POST /api/trading/{strategyId}/stop
 */

import { useCallback, useState } from 'react';
import {
  startTrading,
  pauseTrading,
  resumeTrading,
  stopTrading,
  getActiveSessions,
  TradingSession,
  StopType,
} from '../api/tradingApi';

export function useTradingSession() {
  const [session, setSession] = useState<TradingSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async (strategyId: number, tradingMode: 'PAPER' | 'LIVE' = 'PAPER') => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await startTrading(strategyId, tradingMode);
      setSession(s);
      return s;
    } catch (e) {
      setError('자동매매 시작에 실패했습니다.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const pause = useCallback(async (strategyId: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await pauseTrading(strategyId);
      setSession(s);
      return s;
    } catch (e) {
      setError('일시정지에 실패했습니다.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resume = useCallback(async (strategyId: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await resumeTrading(strategyId);
      setSession(s);
      return s;
    } catch (e) {
      setError('재개에 실패했습니다.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const stop = useCallback(async (strategyId: number, stopType: StopType) => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await stopTrading(strategyId, stopType);
      setSession(s);
      return s;
    } catch (e) {
      setError('자동매매 중단에 실패했습니다.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchActiveSessions = useCallback(async () => {
    const sessions = await getActiveSessions();
    if (sessions.length > 0) setSession(sessions[0]);
    return sessions;
  }, []);

  return { session, isLoading, error, start, pause, resume, stop, fetchActiveSessions };
}
