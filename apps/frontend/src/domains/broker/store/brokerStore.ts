'use client';

import { create } from 'zustand';
import {
  registerBrokerKeys,
  getBrokerKeyStatus,
  getBrokerAccountBalance,
  disconnectBrokerKey,
} from '../api/brokerApi';

export type InvestmentMode = 'paper' | 'live';
export type ConnectionStatusType = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface ModeConnectionState {
  connectionStatus: ConnectionStatusType;
  lastConnected: string | null;
  accountNumber: string | null;
  tokenStatus: string;
  tokenExpiresAt: string | null;
  marketOpen: boolean;
  marketStatus: string;
  errorMessage: string | null;
  balance: string | null;
}

interface BrokerState {
  investmentMode: InvestmentMode;

  // 모의투자 필드
  appKey: string;
  appSecret: string;
  accountNumber: string;

  // 실전투자 필드
  liveAppKey: string;
  liveAppSecret: string;
  liveAccountNumber: string;
  hasAgreedToTerms: boolean;

  // 모드별 연결 상태
  paperConnection: ModeConnectionState;
  liveConnection: ModeConnectionState;

  setInvestmentMode: (mode: InvestmentMode) => void;
  setAppKey: (value: string) => void;
  setAppSecret: (value: string) => void;
  setAccountNumber: (value: string) => void;
  setLiveAppKey: (value: string) => void;
  setLiveAppSecret: (value: string) => void;
  setLiveAccountNumber: (value: string) => void;
  setHasAgreedToTerms: (value: boolean) => void;
  connect: () => void;
  disconnect: () => void;
  fetchStatus: () => Promise<void>;
  initConnections: () => Promise<void>;
  reset: () => void;

  // 현재 모드의 연결 상태 가져오기 헬퍼
  getCurrentConnection: () => ModeConnectionState;
}

const defaultConnectionState: ModeConnectionState = {
  connectionStatus: 'disconnected',
  lastConnected: null,
  accountNumber: null,
  tokenStatus: '미발급',
  tokenExpiresAt: null,
  marketOpen: false,
  marketStatus: '휴장',
  errorMessage: null,
  balance: null,
};

export const useBrokerStore = create<BrokerState>()((set, get) => ({
  investmentMode: 'paper',

  appKey: '',
  appSecret: '',
  accountNumber: '',

  liveAppKey: '',
  liveAppSecret: '',
  liveAccountNumber: '',
  hasAgreedToTerms: false,

  paperConnection: { ...defaultConnectionState },
  liveConnection: { ...defaultConnectionState },

  setInvestmentMode: (mode) => set({ investmentMode: mode }),
  setAppKey: (value) => set({ appKey: value }),
  setAppSecret: (value) => set({ appSecret: value }),
  setAccountNumber: (value) => set({ accountNumber: value }),
  setLiveAppKey: (value) => set({ liveAppKey: value }),
  setLiveAppSecret: (value) => set({ liveAppSecret: value }),
  setLiveAccountNumber: (value) => set({ liveAccountNumber: value }),
  setHasAgreedToTerms: (value) => set({ hasAgreedToTerms: value }),

  getCurrentConnection: () => {
    const state = get();
    return state.investmentMode === 'live' ? state.liveConnection : state.paperConnection;
  },

  connect: async () => {
    const state = get();
    const isLive = state.investmentMode === 'live';
    const appKey = isLive ? state.liveAppKey : state.appKey;
    const appSecret = isLive ? state.liveAppSecret : state.appSecret;
    const rawAccount = isLive ? state.liveAccountNumber : state.accountNumber;
    const accountNumber = rawAccount.includes('-') ? rawAccount : `${rawAccount}-01`;
    const tradingMode = isLive ? 'LIVE' : 'PAPER';
    const connectionKey = isLive ? 'liveConnection' : 'paperConnection';

    set({
      [connectionKey]: {
        ...state[connectionKey],
        connectionStatus: 'connecting',
        errorMessage: null,
      },
    });

    try {
      await registerBrokerKeys({ appKey, appSecret, accountNumber, tradingMode });
      set({
        [connectionKey]: {
          ...state[connectionKey],
          connectionStatus: 'connected',
          lastConnected: new Date().toLocaleString('ko-KR'),
          accountNumber,
          tokenStatus: '발급됨',
          errorMessage: null,
        },
      });
      // 성공 후 잔액 조회
      get().fetchStatus();
    } catch (err) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      const message =
        error?.response?.data?.error?.message ||
        'API 키 연결에 실패했습니다. 키를 다시 확인해주세요.';
      set({
        [connectionKey]: {
          ...state[connectionKey],
          connectionStatus: 'error',
          tokenStatus: '미발급',
          errorMessage: message,
        },
      });
    }
  },

  disconnect: async () => {
    const state = get();
    const isLive = state.investmentMode === 'live';
    const tradingMode = isLive ? 'LIVE' : 'PAPER';
    const connectionKey = isLive ? 'liveConnection' : 'paperConnection';

    try {
      await disconnectBrokerKey(tradingMode);
      set({
        [connectionKey]: { ...defaultConnectionState },
        ...(isLive
          ? { liveAppKey: '', liveAppSecret: '', liveAccountNumber: '', hasAgreedToTerms: false }
          : { appKey: '', appSecret: '', accountNumber: '' }),
      });
    } catch (error) {
      console.error('Failed to disconnect broker key:', error);
      // Even if API fails, we might want to reset the local state, but usually we just show error.
      // For now, let's reset it anyway to allow the user to try again.
      set({
        [connectionKey]: { ...defaultConnectionState },
        ...(isLive
          ? { liveAppKey: '', liveAppSecret: '', liveAccountNumber: '', hasAgreedToTerms: false }
          : { appKey: '', appSecret: '', accountNumber: '' }),
      });
    }
  },

  fetchStatus: async () => {
    const state = get();
    const isLive = state.investmentMode === 'live';
    const tradingMode = isLive ? 'LIVE' : 'PAPER';
    const connectionKey = isLive ? 'liveConnection' : 'paperConnection';

    try {
      const status = await getBrokerKeyStatus(tradingMode);
      if (status.isConnected) {
        let balance = state[connectionKey].balance;
        try {
          const balanceRes = await getBrokerAccountBalance(tradingMode);
          balance = balanceRes.balance;
        } catch {
          // 잔액 조회 실패 시 기존 값 혹은 유지
        }

        set({
          ...(isLive && { hasAgreedToTerms: true }),
          [connectionKey]: {
            ...state[connectionKey],
            connectionStatus: 'connected',
            lastConnected: status.lastConnected,
            accountNumber: status.accountNumber,
            tokenStatus: status.tokenStatus,
            tokenExpiresAt: status.tokenExpiresAt,
            marketOpen: status.marketOpen,
            marketStatus: status.marketStatus,
            balance,
          },
        });
      } else {
        set({
          [connectionKey]: {
            ...state[connectionKey],
            connectionStatus: 'disconnected',
            lastConnected: null,
            accountNumber: null,
            tokenStatus: status.tokenStatus ?? '미발급',
            tokenExpiresAt: null,
            marketOpen: status.marketOpen,
            marketStatus: status.marketStatus,
            balance: null,
            errorMessage: null,
          },
        });
      }
    } catch {
      // 상태 조회 실패 시 무시 (로그인 안 된 상태 등)
    }
  },

  initConnections: async () => {
    // 1. Fetch Paper mode status
    try {
      const paperStatus = await getBrokerKeyStatus('PAPER');
      if (paperStatus.isConnected) {
        let balance = get().paperConnection.balance;
        try {
          const balanceRes = await getBrokerAccountBalance('PAPER');
          balance = balanceRes.balance;
        } catch {
          // ignore error
        }
        set((state) => ({
          paperConnection: {
            ...state.paperConnection,
            connectionStatus: 'connected',
            lastConnected: paperStatus.lastConnected,
            accountNumber: paperStatus.accountNumber,
            tokenStatus: paperStatus.tokenStatus,
            tokenExpiresAt: paperStatus.tokenExpiresAt,
            marketOpen: paperStatus.marketOpen,
            marketStatus: paperStatus.marketStatus,
            balance,
          },
        }));
      } else {
        set((state) => ({
          paperConnection: {
            ...state.paperConnection,
            connectionStatus: 'disconnected',
            lastConnected: null,
            accountNumber: null,
            tokenStatus: paperStatus.tokenStatus ?? '미발급',
            tokenExpiresAt: null,
            marketOpen: paperStatus.marketOpen,
            marketStatus: paperStatus.marketStatus,
            balance: null,
            errorMessage: null,
          },
        }));
      }
    } catch {
      // ignore error
    }

    // 2. Fetch Live mode status
    try {
      const liveStatus = await getBrokerKeyStatus('LIVE');
      if (liveStatus.isConnected) {
        let balance = get().liveConnection.balance;
        try {
          const balanceRes = await getBrokerAccountBalance('LIVE');
          balance = balanceRes.balance;
        } catch {
          // ignore error
        }
        set((state) => ({
          hasAgreedToTerms: true,
          liveConnection: {
            ...state.liveConnection,
            connectionStatus: 'connected',
            lastConnected: liveStatus.lastConnected,
            accountNumber: liveStatus.accountNumber,
            tokenStatus: liveStatus.tokenStatus,
            tokenExpiresAt: liveStatus.tokenExpiresAt,
            marketOpen: liveStatus.marketOpen,
            marketStatus: liveStatus.marketStatus,
            balance,
          },
        }));
      } else {
        set((state) => ({
          liveConnection: {
            ...state.liveConnection,
            connectionStatus: 'disconnected',
            lastConnected: null,
            accountNumber: null,
            tokenStatus: liveStatus.tokenStatus ?? '미발급',
            tokenExpiresAt: null,
            marketOpen: liveStatus.marketOpen,
            marketStatus: liveStatus.marketStatus,
            balance: null,
            errorMessage: null,
          },
        }));
      }
    } catch {
      // ignore error
    }
  },

  reset: () =>
    set({
      appKey: '',
      appSecret: '',
      accountNumber: '',
      liveAppKey: '',
      liveAppSecret: '',
      liveAccountNumber: '',
      hasAgreedToTerms: false,
      paperConnection: { ...defaultConnectionState },
      liveConnection: { ...defaultConnectionState },
    }),
}));
