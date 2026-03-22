'use client';

/**
 * useTradingSession
 *
 * 자동매매 세션을 백엔드 API와 연동하는 훅입니다.
 * useTradingControl (프론트 상태머신)을 백엔드 API와 연결합니다.
 *
 * 사용 흐름:
 *   start(strategyId, tradingMode)  → POST /api/trading/start
 *   pause(tradingMode)              → POST /api/trading/pause
 *   resume(tradingMode)             → POST /api/trading/resume
 *   stop(stopType, tradingMode)     → POST /api/trading/stop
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
  TradingMode,
} from '../api/tradingApi';

export function useTradingSession() {
  const [session, setSession] = useState<TradingSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async (strategyId: number, tradingMode: TradingMode = 'PAPER') => {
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

  const pause = useCallback(async (tradingMode: TradingMode = 'PAPER') => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await pauseTrading(tradingMode);
      setSession(s);
      return s;
    } catch (e) {
      setError('일시정지에 실패했습니다.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const resume = useCallback(async (tradingMode: TradingMode = 'PAPER') => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await resumeTrading(tradingMode);
      setSession(s);
      return s;
    } catch (e) {
      setError('재개에 실패했습니다.');
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const stop = useCallback(async (stopType: StopType, tradingMode: TradingMode = 'PAPER') => {
    setIsLoading(true);
    setError(null);
    try {
      const s = await stopTrading(stopType, tradingMode);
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
