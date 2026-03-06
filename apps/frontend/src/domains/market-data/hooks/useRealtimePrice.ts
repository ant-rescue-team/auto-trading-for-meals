import { useEffect, useState } from "react";
import {
  getRealtimePriceSnapshot,
  getRealtimeSseUrl,
  RealtimePriceDto,
  RealtimeSseEnvelope,
} from "@/domains/market-data/api/realtimeApi";

export const useRealtimePrice = (code: string | null) => {
  const normalizedCode = (code ?? "").trim().toUpperCase();
  const [data, setData] = useState<RealtimePriceDto | null>(null);

  useEffect(() => {
    if (!normalizedCode) {
      setData(null);
      return;
    }

    let cancelled = false;

    void getRealtimePriceSnapshot(normalizedCode)
      .then((snapshot) => {
        if (!cancelled && snapshot) {
          setData(snapshot);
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
          setData(payload.data);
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

  return { data };
};
