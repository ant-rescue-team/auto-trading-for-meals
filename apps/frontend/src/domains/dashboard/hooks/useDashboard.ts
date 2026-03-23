'use client';

import { useState, useEffect } from 'react';
import { ElapsedTime } from '../types';
import { ChartTimeframe } from '../constants';
import { useQuery } from '@tanstack/react-query';
import { getActiveSessions } from '@/domains/trading/api/tradingApi';

export function useDashboard() {
  const [activeStrategyId, setActiveStrategyId] = useState<string>('');
  const [isConnected, setIsConnected] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('All');
  const [elapsedTime, setElapsedTime] = useState<ElapsedTime>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  // 백엔드 동기화용 자동매매 상태
  const [tradingStatus, setTradingStatus] = useState<'idle' | 'running' | 'paused' | 'stopping'>(
    'idle',
  );
  const [tradingStartedAt, setTradingStartedAt] = useState<Date | null>(null);

  const isTrading = tradingStatus === 'running';
  const isPaused = tradingStatus === 'paused';
  const isActive = isTrading || isPaused;

  // 데모용 시작 시각 (3일 5시간 23분 전)
  const [mockStartTime] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    d.setHours(d.getHours() - 5);
    d.setMinutes(d.getMinutes() - 23);
    return d;
  });

  // 백엔드 활성 세션 폴링 및 탭 포커스 시 동기화
  const { data: activeSessions } = useQuery({
    queryKey: ['active-sessions'],
    queryFn: getActiveSessions,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (activeSessions && activeSessions.length > 0) {
      const s = activeSessions[0];

      queueMicrotask(() => {
        // 이미 명시적으로 선택한 상황이 아니라면, 또는 실행 중인 전략 위주로 보여주기 위해
        setActiveStrategyId(String(s.strategyId));

        if (s.status === 'RUNNING') {
          setTradingStatus('running');
          setTradingStartedAt(new Date(s.startedAt));
        } else if (s.status === 'PAUSED') {
          setTradingStatus('paused');
          setTradingStartedAt(new Date(s.startedAt));
        } else {
          setTradingStatus('idle');
          setTradingStartedAt(null);
        }
      });
    }
  }, [activeSessions]);

  // 경과 시간 타이머 — 실행 중 또는 일시정지 중 둘 다 표시
  useEffect(() => {
    if (!isActive) return;
    const startTime = tradingStartedAt ?? mockStartTime;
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
  }, [isActive, tradingStartedAt, mockStartTime]);

  // 로딩 스켈레톤
  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 1_200);
    return () => clearTimeout(t);
  }, []);

  return {
    // 상태
    activeStrategyId,
    isConnected,
    isLoading,
    chartTimeframe,
    elapsedTime,
    // 매매 상태
    isTrading,
    isPaused,
    isActive,
    tradingStatus,
    // 액션
    setActiveStrategyId,
    setIsConnected,
    setChartTimeframe,
  };
}
