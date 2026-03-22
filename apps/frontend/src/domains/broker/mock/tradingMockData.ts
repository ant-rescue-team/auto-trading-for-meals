// ── 자동매매 대시보드 MOCK 데이터 ──────────────────────────────────

export type SessionStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'STOPPED';

export type PreflightItem = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type RiskGuardrail = {
  label: string;
  value: string;
  unit: string;
};

export type MockPosition = {
  symbol: string;
  name: string;
  sector: string;
  qty: number;
  avgPrice: number;
  currentPrice: number;
  pnl: number;
  pnlRate: number;
  weight: number;
};

export type OrderStatus = '주문요청' | '접수' | '부분체결' | '체결완료' | '취소' | '거부';

export type MockOrder = {
  id: string;
  time: string;
  symbol: string;
  name: string;
  side: 'BUY' | 'SELL';
  qty: number;
  filledQty: number;
  price: number;
  status: OrderStatus;
  reason?: string;
};

export type EventLogType = 'signal' | 'order' | 'error' | 'system';

export type MockEventLog = {
  id: string;
  time: string;
  type: EventLogType;
  message: string;
};

export type AuditEntry = {
  id: string;
  time: string;
  user: string;
  action: string;
  detail: string;
};

export type StrategyTrust = {
  id: string;
  name: string;
  lastBacktestDate: string;
  cagr: number | null;
  mdd: number | null;
  winRate: number | null;
  paramSummary: string;
};

// ── 전략 신뢰정보 ─────────────────────────────────

export const MOCK_STRATEGIES: StrategyTrust[] = [
  {
    id: '1',
    name: '모멘텀 듀얼 팩터',
    lastBacktestDate: '2026-03-18 14:32',
    cagr: 24.3,
    mdd: -12.8,
    winRate: 62.1,
    paramSummary: 'MA60·신고가20일·ATR손절2.2x·리스크1%',
  },
  {
    id: '2',
    name: '신고가 돌파 전략',
    lastBacktestDate: '2026-03-15 09:15',
    cagr: 31.7,
    mdd: -18.4,
    winRate: 55.8,
    paramSummary: 'MA120·돌파확인·ATR손절1.8x·리스크0.5%',
  },
  {
    id: '3',
    name: '밸류 리밸런싱',
    lastBacktestDate: '2026-03-10 16:45',
    cagr: 15.2,
    mdd: -8.3,
    winRate: 71.4,
    paramSummary: 'PER<10·PBR<1·분기리밸·최대20종목',
  },
];

// ── Pre-flight 체크리스트 ─────────────────────────

export const MOCK_PREFLIGHT: PreflightItem[] = [
  { id: 'api', label: 'API 연결', passed: true, detail: '한국투자증권 연동 정상' },
  { id: 'strategy', label: '전략 선택', passed: true, detail: '모멘텀 듀얼 팩터' },
  { id: 'cash', label: '주문 가능 현금', passed: true, detail: '12,450,000원 확인' },
  { id: 'market', label: '시장 개장 여부', passed: false, detail: '현재 휴장 (15:30 폐장)' },
  { id: 'session', label: '중복 실행 세션', passed: true, detail: '활성 세션 없음' },
];

// ── 리스크 가드레일 ─────────────────────────────

export const MOCK_RISK_GUARDRAILS: RiskGuardrail[] = [
  { label: '1회 주문 최대금액', value: '500,000', unit: '원' },
  { label: '일일 최대손실', value: '-200,000', unit: '원' },
  { label: '최대 보유종목', value: '10', unit: '종목' },
  { label: '동시 주문 수', value: '3', unit: '건' },
  { label: '슬리피지 가정', value: '0.1', unit: '%' },
  { label: '수수료 가정', value: '0.015', unit: '%' },
];

// ── 포지션(보유종목) ─────────────────────────────

export const MOCK_POSITIONS: MockPosition[] = [
  { symbol: '005930', name: '삼성전자', sector: 'IT', qty: 15, avgPrice: 72500, currentPrice: 74200, pnl: 25500, pnlRate: 2.34, weight: 18.2 },
  { symbol: '000660', name: 'SK하이닉스', sector: 'IT', qty: 5, avgPrice: 178000, currentPrice: 185600, pnl: 38000, pnlRate: 4.27, weight: 15.2 },
  { symbol: '035720', name: '카카오', sector: '통신', qty: 20, avgPrice: 48500, currentPrice: 46200, pnl: -46000, pnlRate: -4.74, weight: 15.1 },
  { symbol: '068270', name: '셀트리온', sector: '바이오', qty: 8, avgPrice: 185000, currentPrice: 192300, pnl: 58400, pnlRate: 3.95, weight: 25.2 },
  { symbol: '055550', name: '신한지주', sector: '금융', qty: 30, avgPrice: 45300, currentPrice: 46800, pnl: 45000, pnlRate: 3.31, weight: 23.0 },
  { symbol: '003670', name: '포스코퓨처엠', sector: '소재', qty: 3, avgPrice: 298000, currentPrice: 285000, pnl: -39000, pnlRate: -4.36, weight: 3.3 },
];

// ── 주문/체결 ─────────────────────────────────

export const MOCK_ORDERS: MockOrder[] = [
  { id: 'ORD001', time: '09:01:12', symbol: '005930', name: '삼성전자', side: 'BUY', qty: 10, filledQty: 10, price: 72500, status: '체결완료' },
  { id: 'ORD002', time: '09:05:34', symbol: '000660', name: 'SK하이닉스', side: 'BUY', qty: 5, filledQty: 5, price: 178000, status: '체결완료' },
  { id: 'ORD003', time: '09:12:07', symbol: '035720', name: '카카오', side: 'BUY', qty: 20, filledQty: 15, price: 48500, status: '부분체결' },
  { id: 'ORD004', time: '09:30:45', symbol: '068270', name: '셀트리온', side: 'BUY', qty: 8, filledQty: 0, price: 185000, status: '접수' },
  { id: 'ORD005', time: '10:15:22', symbol: '005930', name: '삼성전자', side: 'SELL', qty: 5, filledQty: 0, price: 74500, status: '주문요청' },
  { id: 'ORD006', time: '10:20:11', symbol: '003670', name: '포스코퓨처엠', side: 'BUY', qty: 5, filledQty: 0, price: 290000, status: '거부', reason: '주문가능현금 부족' },
  { id: 'ORD007', time: '10:25:03', symbol: '055550', name: '신한지주', side: 'SELL', qty: 10, filledQty: 10, price: 46800, status: '체결완료' },
  { id: 'ORD008', time: '11:00:55', symbol: '035720', name: '카카오', side: 'SELL', qty: 5, filledQty: 0, price: 47000, status: '취소', reason: '사용자 취소' },
];

// ── 이벤트/로그 ─────────────────────────────────

export const MOCK_EVENT_LOGS: MockEventLog[] = [
  { id: 'E01', time: '09:00:00', type: 'system', message: '자동매매 세션 시작 (모멘텀 듀얼 팩터 / PAPER)' },
  { id: 'E02', time: '09:00:05', type: 'system', message: 'Pre-flight 체크 통과 (5/5)' },
  { id: 'E03', time: '09:01:10', type: 'signal', message: '[진입] 삼성전자 — 종가 > MA60, 신고가 근접도 0.95 이상' },
  { id: 'E04', time: '09:01:12', type: 'order', message: '삼성전자 매수 10주 @ 72,500원 → 체결완료' },
  { id: 'E05', time: '09:05:30', type: 'signal', message: '[진입] SK하이닉스 — MA60 돌파, 거래대금 상위' },
  { id: 'E06', time: '09:05:34', type: 'order', message: 'SK하이닉스 매수 5주 @ 178,000원 → 체결완료' },
  { id: 'E07', time: '09:12:05', type: 'signal', message: '[진입] 카카오 — 모멘텀 점수 0.82, 업종 강세' },
  { id: 'E08', time: '09:12:07', type: 'order', message: '카카오 매수 20주 중 15주 체결 (부분체결)' },
  { id: 'E09', time: '09:30:45', type: 'signal', message: '[진입] 셀트리온 — 신고가 돌파 확인' },
  { id: 'E10', time: '10:15:20', type: 'signal', message: '[청산] 삼성전자 5주 — ATR 손절선 근접 (손절폭 2.2xATR14)' },
  { id: 'E11', time: '10:20:11', type: 'error', message: '[거부] 포스코퓨처엠 매수 — 주문가능현금이 부족합니다' },
  { id: 'E12', time: '10:25:01', type: 'signal', message: '[청산] 신한지주 10주 — 종가 < MA20 (2일 연속)' },
  { id: 'E13', time: '10:25:03', type: 'order', message: '신한지주 매도 10주 @ 46,800원 → 체결완료' },
  { id: 'E14', time: '11:00:50', type: 'signal', message: '[취소] 카카오 매도 주문 — 사용자 수동 취소' },
  { id: 'E15', time: '11:30:00', type: 'system', message: '다음 리밸런싱 예정: 14:30:00' },
];

// ── 이력/감사 추적 ─────────────────────────────

export const MOCK_AUDIT_LOG: AuditEntry[] = [
  { id: 'A01', time: '2026-03-20 09:00:00', user: 'user@oatmeal.kr', action: '세션 시작', detail: '전략: 모멘텀 듀얼 팩터 / PAPER / 리스크 1%' },
  { id: 'A02', time: '2026-03-20 10:30:00', user: 'user@oatmeal.kr', action: '일시정지', detail: '수동 일시정지' },
  { id: 'A03', time: '2026-03-20 10:45:00', user: 'user@oatmeal.kr', action: '재개', detail: '일시정지 해제' },
  { id: 'A04', time: '2026-03-19 09:00:00', user: 'user@oatmeal.kr', action: '세션 시작', detail: '전략: 신고가 돌파 전략 / PAPER / 리스크 0.5%' },
  { id: 'A05', time: '2026-03-19 15:30:00', user: 'user@oatmeal.kr', action: '세션 중지', detail: '장 마감 자동 중지 / 순차 청산 완료' },
  { id: 'A06', time: '2026-03-18 09:00:00', user: 'user@oatmeal.kr', action: '세션 시작', detail: '전략: 밸류 리밸런싱 / LIVE / 리스크 0.8%' },
  { id: 'A07', time: '2026-03-18 11:22:00', user: 'user@oatmeal.kr', action: '킬스위치', detail: '긴급 전체 청산 (시장가)' },
];
