import { useEffect, useState } from "react";
import {
  getRealtimePriceSnapshot,
  getRealtimeSseUrl,
  RealtimePriceDto,
  RealtimeSseEnvelope,
} from "@/domains/market-data/api/realtimeApi";

export const useRealtimePrice = (code: string | null) => {
  const normalizedCode = (code ?? "").trim().toUpperCase();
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

    const eventSource = new EventSource(getRealtimeSseUrl(normalizedCode), {
      withCredentials: true,
    });

    const onPrice = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as RealtimeSseEnvelope;
        if (payload?.data) {
          setLatest({ code: normalizedCode, data: payload.data });
        }
      } catch {
        // no-op
      }
    };

    eventSource.addEventListener("price", onPrice as EventListener);

    eventSource.onerror = () => {
      // EventSource handles reconnect internally.
    };

    return () => {
      cancelled = true;
      eventSource.removeEventListener("price", onPrice as EventListener);
      eventSource.close();
    };
  }, [normalizedCode]);

  const data = latest?.code === normalizedCode ? latest.data : null;

  return { data };
};
