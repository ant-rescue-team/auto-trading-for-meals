import { getRealtimeSseUrl, RealtimePriceDto, RealtimeSseEnvelope } from './realtimeApi';

export type RealtimePriceSubscriber = (data: RealtimePriceDto) => void;

class RealtimeConnectionManager {
  private subscribers: Map<string, Set<RealtimePriceSubscriber>> = new Map();
  private eventSource: EventSource | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  public subscribe(code: string, callback: RealtimePriceSubscriber) {
    if (!this.subscribers.has(code)) {
      this.subscribers.set(code, new Set());
    }
    this.subscribers.get(code)!.add(callback);
    this.scheduleReconnect();
  }

  public unsubscribe(code: string, callback: RealtimePriceSubscriber) {
    const subs = this.subscribers.get(code);
    if (subs) {
      subs.delete(callback);
      if (subs.size === 0) {
        this.subscribers.delete(code);
      }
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

    this.eventSource = new EventSource(getRealtimeSseUrl(codes), {
      withCredentials: true,
    });

    this.eventSource.addEventListener('price', ((event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as RealtimeSseEnvelope;
        if (payload?.code && payload.data) {
          const subs = this.subscribers.get(payload.code);
          if (subs) {
            subs.forEach((cb) => cb(payload.data!));
          }
        }
      } catch {
        // no-op
      }
    }) as EventListener);

    this.eventSource.onerror = () => {
      // EventSource reconnects internally for the SAME url.
      // We only recreate it manually when the URL (codes) changes.
    };
  }
}

export const realtimeConnectionManager = new RealtimeConnectionManager();
