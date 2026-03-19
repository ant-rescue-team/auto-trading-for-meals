'use client';

/**
 * useMarketStatus
 *
 * KRX 정규장 시간(평일 09:00 ~ 15:30 KST)을 기준으로 시장 상태를 계산합니다.
 *
 * TODO: 공휴일 반영이 필요한 경우 백엔드에서 GET /api/market/status 를 구현하고
 *       아래 `fetchMarketStatus()`를 활성화하세요.
 *       KIS API 참고: 국내 휴장일 조회 (TR: CTCA0903R)
 */

import { useState, useEffect } from 'react';

export type MarketPhase = 'pre' | 'open' | 'post' | 'closed';

export interface MarketStatus {
  isOpen: boolean;
  phase: MarketPhase;
  /** 상태 레이블: "장 중" | "장 전" | "장 마감" */
  label: string;
  /** 보조 텍스트: "1시간 30분 후 장 마감" | "내일 9시간 후 장 시작" 등 */
  subLabel: string;
}

// KRX 정규장 시간 (분 단위)
const OPEN_AT = 9 * 60; // 09:00 → 540분
const CLOSE_AT = 15 * 60 + 30; // 15:30 → 930분

/** KST 기준 현재 시간을 Date 로 반환 */
function kstNow(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
}

/** 분을 "X시간 Y분" 형식으로 포맷 */
function fmtDiff(mins: number): string {
  if (mins <= 0) return '잠시';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

function compute(): MarketStatus {
  const now = kstNow();
  const dow = now.getDay(); // 0=일, 1=월 ~ 5=금, 6=토
  const totalMins = now.getHours() * 60 + now.getMinutes();
  const isWeekday = dow >= 1 && dow <= 5;

  // 주말
  if (!isWeekday) {
    const daysToMon = dow === 6 ? 2 : 1;
    return {
      isOpen: false,
      phase: 'closed',
      label: '장 마감',
      subLabel: `${daysToMon}일 후 장 시작`,
    };
  }

  // 장 전 (09:00 이전)
  if (totalMins < OPEN_AT) {
    return {
      isOpen: false,
      phase: 'pre',
      label: '장 전',
      subLabel: `${fmtDiff(OPEN_AT - totalMins)} 후 장 시작`,
    };
  }

  // 정규장 (09:00 ~ 15:30)
  if (totalMins < CLOSE_AT) {
    return {
      isOpen: true,
      phase: 'open',
      label: '장 중',
      subLabel: `${fmtDiff(CLOSE_AT - totalMins)} 후 장 마감`,
    };
  }

  // 장 후 (15:30 이후)
  if (dow === 5) {
    // 금요일 → 월요일
    return {
      isOpen: false,
      phase: 'post',
      label: '장 마감',
      subLabel: '3일 후 장 시작',
    };
  }
  const minsToNextOpen = 24 * 60 - totalMins + OPEN_AT;
  return {
    isOpen: false,
    phase: 'post',
    label: '장 마감',
    subLabel: `내일 ${fmtDiff(minsToNextOpen)} 후 장 시작`,
  };
}

/**
 * 시장 개장 상태를 반환하는 훅. 1분마다 자동 갱신됩니다.
 *
 * @example
 * const { isOpen, label, subLabel } = useMarketStatus();
 */
export function useMarketStatus(): MarketStatus {
  const [status, setStatus] = useState<MarketStatus>(compute);

  useEffect(() => {
    // 다음 정각 분에 맞춰 첫 갱신, 이후 60초 간격
    const msUntilNextMinute = (60 - new Date().getSeconds()) * 1000;
    let intervalId: ReturnType<typeof setInterval>;

    const timeoutId = setTimeout(() => {
      setStatus(compute());
      intervalId = setInterval(() => setStatus(compute()), 60_000);
    }, msUntilNextMinute);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, []);

  return status;
}
