import { useEffect, useState } from 'react';
import { getRealtimePriceSnapshot, RealtimePriceDto } from '@/domains/market-data/api/realtimeApi';
import { realtimeConnectionManager } from '@/domains/market-data/api/RealtimeConnectionManager';

const normalizeRealtimeCode = (code: string | number | null | undefined): string => {
  const normalized = (code !== null && code !== undefined ? String(code) : '')
    .trim()
    .toUpperCase();
  if (normalized.length === 7 && normalized.startsWith('A')) {
    return normalized.slice(1);
  }
  return normalized;
};

export const useRealtimePrice = (code: string | number | null | undefined) => {
  const normalizedCode = normalizeRealtimeCode(code);
  const [latest, setLatest] = useState<{ code: string; data: RealtimePriceDto } | null>(null);

  useEffect(() => {
    if (!normalizedCode) {
      return;
    }

    let cancelled = false;

    void getRealtimePriceSnapshot(normalizedCode)
      .then((snapshot) => {
        if (!cancelled && snapshot) {
          setLatest({ code: normalizedCode, data: snapshot });
        }
      })
      .catch(() => {
        // no-op
      });

    const onPrice = (payload: RealtimePriceDto) => {
      setLatest({ code: normalizedCode, data: payload });
    };

    realtimeConnectionManager.subscribe(normalizedCode, onPrice);

    return () => {
      cancelled = true;
      realtimeConnectionManager.unsubscribe(normalizedCode, onPrice);
    };
  }, [normalizedCode]);

  const data = latest?.code === normalizedCode ? latest.data : null;

  return { data };
};
