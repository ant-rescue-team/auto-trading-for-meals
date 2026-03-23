import { getRealtimePriceSnapshot, getRealtimeSseUrl, RealtimePriceDto, RealtimeSseEnvelope } from './realtimeApi';

export type RealtimePriceSubscriber = (data: RealtimePriceDto) => void;

const normalizeRealtimeCode = (code: string): string => {
  const normalized = code.trim().toUpperCase();
  if (normalized.length === 7 && normalized.startsWith('A')) {
    return normalized.slice(1);
  }
  return normalized;
};

class RealtimeConnectionManager {
  private subscribers: Map<string, Set<RealtimePriceSubscriber>> = new Map();
  private eventSource: EventSource | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private staleFallbackTimer: ReturnType<typeof setInterval> | null = null;
  private fallbackInFlight = false;
  private lastDispatchAt = 0;

  public subscribe(code: string, callback: RealtimePriceSubscriber) {
    const normalizedCode = normalizeRealtimeCode(code);
    if (!this.subscribers.has(normalizedCode)) {
      this.subscribers.set(normalizedCode, new Set());
    }
    this.subscribers.get(normalizedCode)!.add(callback);
    this.ensureStaleFallbackTimer();
    this.scheduleReconnect();
  }

  public unsubscribe(code: string, callback: RealtimePriceSubscriber) {
    const normalizedCode = normalizeRealtimeCode(code);
    const subs = this.subscribers.get(normalizedCode);
    if (subs) {
      subs.delete(callback);
      if (subs.size === 0) {
        this.subscribers.delete(normalizedCode);
      }
      this.ensureStaleFallbackTimer();
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.reconnect();
    }, 50); // Debounce reconnections to batch multiple subscribe/unsubscribe calls
  }

  private reconnect() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    const codes = Array.from(this.subscribers.keys());
    if (codes.length === 0) return;

    const handlePriceEvent = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as RealtimeSseEnvelope;
        if (payload?.code && payload.data) {
          const normalizedCode = normalizeRealtimeCode(payload.code);
          this.dispatchPrice(normalizedCode, payload.data);
        }
      } catch {
        // no-op
      }
    };

    this.eventSource = new EventSource(getRealtimeSseUrl(codes), {
      withCredentials: true,
    });

    this.eventSource.onopen = () => {
      this.lastDispatchAt = Date.now();
    };
    this.eventSource.addEventListener('price', handlePriceEvent as EventListener);

    this.eventSource.onerror = () => {
      // EventSource reconnects internally for the SAME url.
      // We only recreate it manually when the URL (codes) changes.
    };
  }

  private dispatchPrice(code: string, data: RealtimePriceDto) {
    const subs = this.subscribers.get(code);
    if (!subs || subs.size === 0) {
      return;
    }
    this.lastDispatchAt = Date.now();
    subs.forEach((cb) => cb(data));
  }

  private ensureStaleFallbackTimer() {
    const hasSubscribers = this.subscribers.size > 0;
    if (!hasSubscribers) {
      if (this.staleFallbackTimer) {
        clearInterval(this.staleFallbackTimer);
        this.staleFallbackTimer = null;
      }
      this.lastDispatchAt = 0;
      return;
    }

    if (!this.staleFallbackTimer) {
      this.staleFallbackTimer = setInterval(() => {
        void this.runStaleFallback();
      }, 3000);
    }
  }

  private async runStaleFallback() {
    if (this.subscribers.size === 0 || this.fallbackInFlight) {
      return;
    }
    const staleMs = Date.now() - this.lastDispatchAt;
    if (this.lastDispatchAt > 0 && staleMs < 6000) {
      return;
    }

    this.fallbackInFlight = true;
    try {
      const codes = Array.from(this.subscribers.keys());
      await Promise.all(codes.map(async (code) => {
        try {
          const snapshot = await getRealtimePriceSnapshot(code);
          if (snapshot) {
            this.dispatchPrice(code, snapshot);
          }
        } catch {
          // no-op
        }
      }));
    } finally {
      this.fallbackInFlight = false;
    }
  }
}

export const realtimeConnectionManager = new RealtimeConnectionManager();
