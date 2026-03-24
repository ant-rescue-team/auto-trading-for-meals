import { StrategyWorkspaceJson } from '@/domains/strategy/contracts/strategyContract';

export const STRATEGY_WORKSPACE_MOCK: StrategyWorkspaceJson = {
  schemaVersion: 1,
  backtestDefaults: {
    startDate: '2015-01-01',
    endDate: '2026-03-01',
    backtestRangeMode: 'FIVE_YEARS',
    fee: '0.1%',
    slippage: '0.00%',
    capital: '50000000',
    rebalanceCycle: 'WEEKLY',
    maxHoldings: '10',
  },
  strategies: [
    {
      id: 1,
      clientId: 'strategy-root',
      name: '추세 기본형',
      description: 'Universe: KOSPI · Rebalance: 1개월 · Max holdings: 10',
      status: 'ready',
      scope: {
        targetMode: 'universe',
        universeMarkets: ['KOSPI'],
        symbols: [],
        sectorMajors: ['IT'],
        sectors: [
          { sectorMajor: 'IT', sector: '반도체' },
          { sectorMajor: 'IT', sector: '전자결제' },
        ],
      },
      buyPriority: {
        primaryCode: 'momentum-score',
        primaryDirection: 'DESC',
        secondaryCode: 'relative-trade-value',
        secondaryDirection: 'DESC',
      },
      rulesBySection: {
        universe: [],
        entry: [
          {
            id: 'entry-1',
            section: 'entry',
            order: 1,
            templateCode: 'PRICE_OVER_MA',
            expression: '종가 > MA60',
            params: [{ order: 1, key: 'ma_period', type: 'number', value: 60 }],
            enabled: true,
          },
        ],
        regime: [],
        sizing: [
          {
            id: 'sizing-1',
            section: 'sizing',
            order: 1,
            templateCode: 'MAX_WEIGHT',
            expression: '최대보유비중 = 0.10',
            params: [{ order: 1, key: 'max_weight', type: 'number', value: 0.1 }],
            enabled: true,
          },
        ],
        exit: [
          {
            id: 'exit-1',
            section: 'exit',
            order: 1,
            templateCode: 'ATR_STOP',
            expression: '손절폭 = 2 * ATR14',
            params: [
              { order: 1, key: 'atr_multiplier', type: 'number', value: 2 },
              { order: 2, key: 'atr_period', type: 'number', value: 14 },
            ],
            enabled: true,
          },
        ],
      },
      backtestState: 'done',
      ui: {
        mode: 'preset',
        isCompleted: true,
        hasCompletedOnce: true,
        editingSection: null,
      },
    },
    {
      id: 2,
      clientId: 'strategy-2',
      name: '모멘텀 실험형',
      description: '유니버스(KOSPI, KOSDAQ) 테스트 중',
      status: 'draft',
      scope: {
        targetMode: 'universe',
        universeMarkets: ['KOSPI', 'KOSDAQ'],
        symbols: [],
        sectorMajors: [],
        sectors: [],
      },
      buyPriority: {
        primaryCode: 'momentum-score',
        primaryDirection: 'DESC',
        secondaryCode: null,
        secondaryDirection: 'DESC',
      },
      rulesBySection: {
        universe: [
          {
            id: 'universe-2-1',
            section: 'universe',
            order: 1,
            templateCode: 'AVG_TRADE_VALUE_MIN',
            expression: '20일평균거래대금 >= 2000000000',
            params: [
              { order: 1, key: 'avg_days', type: 'number', value: 20 },
              { order: 2, key: 'min_trade_value', type: 'number', value: 2000000000 },
            ],
            enabled: true,
          },
        ],
        entry: [
          {
            id: 'entry-2-1',
            section: 'entry',
            order: 1,
            templateCode: 'MOMENTUM_SCORE_MIN',
            expression: '모멘텀점수 >= 70',
            params: [{ order: 1, key: 'min_score', type: 'number', value: 70 }],
            enabled: true,
          },
        ],
        regime: [],
        sizing: [],
        exit: [],
      },
      backtestState: 'none',
      ui: {
        mode: 'custom',
        isCompleted: false,
        hasCompletedOnce: false,
        editingSection: 'regime',
      },
    },
  ],
};
