'use client';

import { create } from 'zustand';

export type InvestmentMode = 'paper' | 'live';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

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

  connectionStatus: ConnectionStatus;
  lastConnected: string | null;
  tokenStatus: string;

  setInvestmentMode: (mode: InvestmentMode) => void;
  setAppKey: (value: string) => void;
  setAppSecret: (value: string) => void;
  setAccountNumber: (value: string) => void;
  setLiveAppKey: (value: string) => void;
  setLiveAppSecret: (value: string) => void;
  setLiveAccountNumber: (value: string) => void;
  setHasAgreedToTerms: (value: boolean) => void;
  connect: () => void;
  reset: () => void;
}

export const useBrokerStore = create<BrokerState>()((set) => ({
  investmentMode: 'paper',

  appKey: '',
  appSecret: '',
  accountNumber: '',

  liveAppKey: '',
  liveAppSecret: '',
  liveAccountNumber: '',
  hasAgreedToTerms: false,

  connectionStatus: 'disconnected',
  lastConnected: null,
  tokenStatus: '미발급',

  setInvestmentMode: (mode) => set({ investmentMode: mode }),
  setAppKey: (value) => set({ appKey: value }),
  setAppSecret: (value) => set({ appSecret: value }),
  setAccountNumber: (value) => set({ accountNumber: value }),
  setLiveAppKey: (value) => set({ liveAppKey: value }),
  setLiveAppSecret: (value) => set({ liveAppSecret: value }),
  setLiveAccountNumber: (value) => set({ liveAccountNumber: value }),
  setHasAgreedToTerms: (value) => set({ hasAgreedToTerms: value }),

  connect: () => {
    set({ connectionStatus: 'connecting' });
    // TODO: 실제 API 연동 시 여기에 비동기 로직 추가 (T7-1-3)
    setTimeout(() => {
      set({
        connectionStatus: 'connected',
        lastConnected: new Date().toLocaleString('ko-KR'),
        tokenStatus: '발급됨',
      });
    }, 1500);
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
      connectionStatus: 'disconnected',
      lastConnected: null,
      tokenStatus: '미발급',
    }),
}));
