import {
  getStrategyBacktestGlobalProgressSseUrl,
  StrategyBacktestProgressResult,
} from '@/domains/strategy/api/strategyBacktestApi';
import { refreshAccessToken } from '@/domains/auth/api/authApi';
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/authToken';

const TERMINAL_STATUSES = new Set(['COMPLETED', 'SUCCESS', 'SUCCEEDED', 'PREPARED', 'FAILED', 'CANCELED', 'CANCELLED']);
const SUCCESS_STATUSES = new Set(['COMPLETED', 'SUCCESS', 'SUCCEEDED', 'PREPARED']);
const CANCELED_STATUSES = new Set(['CANCELED', 'CANCELLED']);
type TerminalProgressListener = (payload: StrategyBacktestProgressResult) => void;

class BacktestProgressNotificationManager {
  private eventSource: EventSource | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private latestStatusByBacktestId: Map<string, string> = new Map();
  private permissionRequested = false;
  private terminalListeners: Set<TerminalProgressListener> = new Set();
  private recoveringAuth = false;

  public ensureConnected() {
    if (typeof window === 'undefined') return;
    if (this.eventSource) return;
    this.connect();
  }

  public disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.latestStatusByBacktestId.clear();
  }

  public subscribeTerminal(listener: TerminalProgressListener): () => void {
    this.terminalListeners.add(listener);
    return () => {
      this.terminalListeners.delete(listener);
    };
  }

  private connect() {
    if (this.eventSource) return;
    const accessToken = getAccessToken();
    if (!accessToken) return;

    const eventSource = new EventSource(getStrategyBacktestGlobalProgressSseUrl(accessToken), {
      withCredentials: true,
    });

    const consumeProgress = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data) as StrategyBacktestProgressResult;
        this.handleProgress(payload);
      } catch {
        // no-op
      }
    };

    eventSource.addEventListener('progress', consumeProgress as EventListener);
    eventSource.onerror = () => {
      if (!this.eventSource) return;
      void this.recoverAndReconnect(eventSource);
    };

    this.eventSource = eventSource;
  }

  private async recoverAndReconnect(source: EventSource) {
    if (this.recoveringAuth) return;
    this.recoveringAuth = true;

    try {
      if (this.eventSource === source) {
        source.close();
        this.eventSource = null;
      }

      const currentToken = getAccessToken();
      if (!currentToken) {
        this.disconnect();
        return;
      }

      try {
        const refreshed = await refreshAccessToken();
        if (refreshed?.trim()) {
          setAccessToken(refreshed.trim());
        }
      } catch (error) {
        if (this.isAuthFailure(error)) {
          clearAccessToken();
          this.disconnect();
          return;
        }
        this.scheduleReconnect();
        return;
      }

      this.scheduleReconnect();
    } finally {
      this.recoveringAuth = false;
    }
  }

  private isAuthFailure(error: unknown): boolean {
    const status = (error as { response?: { status?: number } })?.response?.status;
    return status === 401 || status === 403;
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.eventSource) {
        this.connect();
      }
    }, 1500);
  }

  private handleProgress(payload: StrategyBacktestProgressResult | null | undefined) {
    if (!payload?.backtestId) return;

    const backtestId = payload.backtestId.trim();
    if (!backtestId) return;

    const normalizedStatus = (payload.status ?? '').trim().toUpperCase();
    const previousStatus = this.latestStatusByBacktestId.get(backtestId);
    this.latestStatusByBacktestId.set(backtestId, normalizedStatus);

    if (!TERMINAL_STATUSES.has(normalizedStatus)) {
      return;
    }
    if (previousStatus && TERMINAL_STATUSES.has(previousStatus)) {
      return;
    }

    this.notify(payload, normalizedStatus);
    this.terminalListeners.forEach((listener) => {
      try {
        listener(payload);
      } catch {
        // no-op
      }
    });
  }

  private notify(payload: StrategyBacktestProgressResult, normalizedStatus: string) {
    if (typeof window === 'undefined') return;
    if (typeof Notification === 'undefined') return;

    const title = CANCELED_STATUSES.has(normalizedStatus)
      ? '백테스트 취소'
      : SUCCESS_STATUSES.has(normalizedStatus)
        ? '백테스트 완료'
        : '백테스트 실패';
    const body = payload.message?.trim() || `백테스트 ID: ${payload.backtestId}`;

    if (Notification.permission === 'granted') {
      const notification = new Notification(title, {
        body,
        tag: `backtest-${payload.backtestId}`,
      });
      notification.onclick = () => {
        try {
          window.focus();
        } catch {
          // no-op
        }
      };
      return;
    }

    if (Notification.permission === 'default' && !this.permissionRequested) {
      this.permissionRequested = true;
      void Notification.requestPermission().then((permission) => {
        if (permission !== 'granted') return;
        const notification = new Notification(title, {
          body,
          tag: `backtest-${payload.backtestId}`,
        });
        notification.onclick = () => {
          try {
            window.focus();
          } catch {
            // no-op
          }
        };
      });
    }
  }
}

export const backtestProgressNotificationManager = new BacktestProgressNotificationManager();
