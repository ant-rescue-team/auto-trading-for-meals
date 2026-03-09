import { useEffect, useState } from "react";
import {
  getRealtimePriceSnapshotBySymbolId,
  getRealtimeSseUrlBySymbolId,
  RealtimePriceDto,
  RealtimeSseEnvelope,
} from "@/domains/market-data/api/realtimeApi";

export const useRealtimePrice = (symbolId?: number | null) => {
  const normalizedSymbolId =
    typeof symbolId === "number" && Number.isFinite(symbolId) && symbolId > 0
      ? Math.trunc(symbolId)
      : null;
  const streamKey = normalizedSymbolId ? `id:${normalizedSymbolId}` : "";
  const [latest, setLatest] = useState<{ key: string; data: RealtimePriceDto } | null>(null);

  useEffect(() => {
    if (!streamKey) {
      return;
    }

    let cancelled = false;

    void getRealtimePriceSnapshotBySymbolId(normalizedSymbolId)
      .then((snapshot) => {
        if (!cancelled && snapshot) {
          setLatest({ key: streamKey, data: snapshot });
        }
      })
      .catch(() => {
        // no-op
      });

    const eventSource = new EventSource(getRealtimeSseUrlBySymbolId(normalizedSymbolId), {
      withCredentials: true,
    });

    const applyEnvelope = (raw: string) => {
      try {
        const payload = JSON.parse(raw) as RealtimeSseEnvelope;
        if (payload?.data) {
          setLatest({ key: streamKey, data: payload.data });
        }
      } catch {
        // no-op
      }
    };

    const onPrice = (event: MessageEvent<string>) => {
      applyEnvelope(event.data);
    };

    const onMessage = (event: MessageEvent<string>) => {
      // Fallback for environments/proxies that drop custom SSE event names.
      applyEnvelope(event.data);
    };

    eventSource.addEventListener("price", onPrice as EventListener);
    eventSource.onmessage = onMessage;

    eventSource.onerror = () => {
      // EventSource reconnects automatically.
    };

    return () => {
      cancelled = true;
      eventSource.removeEventListener("price", onPrice as EventListener);
      eventSource.onmessage = null;
      eventSource.close();
    };
  }, [normalizedSymbolId, streamKey]);

  const data = latest?.key === streamKey ? latest.data : null;

  return { data };
};
