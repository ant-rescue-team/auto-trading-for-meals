'use client';

import { useState, useEffect, useMemo } from 'react';
import { ElapsedTime } from '../types';
import { ChartTimeframe } from '../constants';
import { useQuery } from '@tanstack/react-query';
import { getActiveSessions } from '@/domains/trading/api/tradingApi';
import { useBrokerStore } from '@/domains/broker/store/brokerStore';

export function useDashboard() {
  const investmentMode = useBrokerStore((s) => s.investmentMode);
  const paperConn = useBrokerStore((s) => s.paperConnection);
  const liveConn = useBrokerStore((s) => s.liveConnection);
  const initConnections = useBrokerStore((s) => s.initConnections);

  const storeIsConnected =
    (investmentMode === 'live' ? liveConn : paperConn).connectionStatus === 'connected';

  const [activeStrategyId, setActiveStrategyId] = useState<string>('');
  const [isConnected, setIsConnected] = useState(true); // 초기엔 낙관적으로 연결된 것으로 간주 (플리커 방지)
  const [isInitializing, setIsInitializing] = useState(true); // 연동 확인 중인 상태 추가
  const [isLoading, setIsLoading] = useState(true);
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('1M');
  const [elapsedTime, setElapsedTime] = useState<ElapsedTime>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const tradingMode = investmentMode === 'live' ? 'LIVE' : 'PAPER';

  // 백엔드 활성 세션 폴링 및 탭 포커스 시 동기화
  const { data: activeSessions } = useQuery({
    queryKey: ['active-sessions'],
    queryFn: getActiveSessions,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const activeSession = useMemo(() => {
    return activeSessions?.find((s) => s.tradingMode === tradingMode);
  }, [activeSessions, tradingMode]);

  // 백엔드 동기화용 자동매매 상태
  const tradingStatus = useMemo(() => {
    if (!activeSession) return 'idle';
    if (activeSession.status === 'RUNNING') return 'running';
    if (activeSession.status === 'PAUSED') return 'paused';
    return 'idle';
  }, [activeSession]);

  const tradingStartedAt = useMemo(() => {
    return activeSession?.startedAt ? new Date(activeSession.startedAt) : null;
  }, [activeSession]);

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

  useEffect(() => {
    // 자동매매 세션이 있으면서 아무런 전략도 선택하지 않은 초기 상태일 때만 세션의 전략을 따라갑니다.
    // 기존에는 activeSession이 갱신될 때마다 강제로 화면을 덮어씌워 유저가 다른 전략을 보지 못하게 막혔습니다.
    if (activeSession?.strategyId && !activeStrategyId) {
      queueMicrotask(() => {
        setActiveStrategyId(String(activeSession.strategyId));
      });
    }
  }, [activeSession?.strategyId, activeStrategyId]);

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

  // 로딩 스켈레톤 및 연동 초기화
  useEffect(() => {
    // 앱 진입 시 또는 새로고침 시 연동 상태를 백엔드와 동기화
    initConnections().finally(() => {
      setIsInitializing(false);
      setIsConnected(storeIsConnected); // 연동 확인이 끝난 후 실제 상태로 동기화
    });

    const t = setTimeout(() => setIsLoading(false), 1_200);
    return () => clearTimeout(t);
  }, [initConnections, storeIsConnected]);

  // 스토어 상태가 변경되면 로컬 isConnected 동기화 (초기화 작업이 끝난 이후에만 유효)
  useEffect(() => {
    if (!isInitializing && storeIsConnected !== isConnected) {
      queueMicrotask(() => setIsConnected(storeIsConnected));
    }
  }, [storeIsConnected, isInitializing, isConnected]);

  return {
    // 상태
    activeStrategyId,
    isConnected,
    isInitializing,
    isLoading,
    chartTimeframe,
    elapsedTime,
    activeSessions,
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
