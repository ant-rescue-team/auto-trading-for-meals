'use client';

import { useState, useEffect, useCallback } from 'react';
import { STRATEGIES } from '../mock';
import { ElapsedTime } from '../types';
import { ChartTimeframe } from '../constants';
import { useTradingControl } from './useTradingControl';

export function useDashboard() {
  const [activeStrategyId, setActiveStrategyId] = useState<string>('aggressive');
  const [isConnected, setIsConnected] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('All');
  const [showStopModal, setShowStopModal] = useState(false);
  const [elapsedTime, setElapsedTime] = useState<ElapsedTime>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  // 자동매매 상태머신 (mock: 데모용으로 running 상태로 시작)
  const trading = useTradingControl('running');

  // 데모용 시작 시각 (3일 5시간 23분 전)
  const [mockStartTime] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    d.setHours(d.getHours() - 5);
    d.setMinutes(d.getMinutes() - 23);
    return d;
  });

  // 경과 시간 타이머 — 실행 중 또는 일시정지 중 둘 다 표시
  useEffect(() => {
    if (!trading.isActive) return;
    const startTime = trading.startedAt ?? mockStartTime;
    const tick = () => {
      const diff = Date.now() - startTime.getTime();
      setElapsedTime({
        days: Math.floor(diff / 86_400_000),
        hours: Math.floor((diff % 86_400_000) / 3_600_000),
        minutes: Math.floor((diff % 3_600_000) / 60_000),
        seconds: Math.floor((diff % 60_000) / 1_000),
      });
    };
    tick();
    const id = setInterval(tick, 1_000);
    return () => clearInterval(id);
  }, [trading.isActive, trading.startedAt, mockStartTime]);

  // 로딩 스켈레톤
  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 1_200);
    return () => clearTimeout(t);
  }, []);

  const strategy = STRATEGIES.find((s) => s.id === activeStrategyId) ?? null;

  const handleStop = useCallback(
    async (type: 'market' | 'sequential' = 'sequential') => {
      await trading.stop(type);
      setShowStopModal(false);
    },
    [trading],
  );

  return {
    // 상태
    activeStrategyId,
    isConnected,
    isLoading,
    chartTimeframe,
    showStopModal,
    elapsedTime,
    // 매매 상태 (useTradingControl에서 파생)
    isTrading: trading.isRunning,
    isPaused: trading.isPaused,
    isActive: trading.isActive,
    tradingStatus: trading.status,
    // 파생 데이터
    strategy,
    strategies: STRATEGIES,
    // 액션
    setActiveStrategyId,
    setIsConnected,
    setChartTimeframe,
    setShowStopModal,
    onStart: () => trading.start(activeStrategyId),
    onPause: trading.pause,
    onResume: trading.resume,
    handleStop,
  };
}
