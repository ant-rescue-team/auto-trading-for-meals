'use client';

import { useState, useEffect, useCallback } from 'react';
import { STRATEGIES } from '../mock';
import { ElapsedTime } from '../types';
import { ChartTimeframe } from '../constants';

export function useDashboard() {
  const [activeStrategyId, setActiveStrategyId] = useState<string>('aggressive');
  const [isConnected, setIsConnected] = useState(true);
  const [isTrading, setIsTrading] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('All');
  const [showStopModal, setShowStopModal] = useState(false);
  const [elapsedTime, setElapsedTime] = useState<ElapsedTime>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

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

  return {
    // state
    activeStrategyId,
    isConnected,
    isTrading,
    isLoading,
    chartTimeframe,
    showStopModal,
    elapsedTime,
    // derived
    strategy,
    strategies: STRATEGIES,
    totalAsset,
    totalDailyReturn,
    // actions
    setActiveStrategyId,
    setIsConnected,
    setIsTrading,
    setChartTimeframe,
    setShowStopModal,
    handleStop,
  };
}
