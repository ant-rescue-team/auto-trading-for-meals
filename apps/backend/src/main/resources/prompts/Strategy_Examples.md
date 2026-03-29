# 오트밀 AI 투자 비서 — 전략 구성 및 Few-Shot 가이드

> 이 문서는 AI가 **전략을 조합하는 논리**와 **출력 예시**를 학습하기 위한 자료입니다.
> `Service_Guide.md`의 라이브러리를 실제 유저 질문에 어떻게 적용하는지 가이드합니다.
> 
> **⚠️ 중요 지침**:
> 1. 아래 예시는 챗봇이 답변 형식을 이해하기 위한 **참조용**일 뿐입니다.
> 2. 실제 사용자로부터 입력된 질문에 대해서는 **항상 새로운 맥락에서 고민하고 답변**을 생성해야 합니다.
> 3. 예시와 유사한 질문이 들어오더라도 단순히 복사해서 답변하지 말고, **사용자의 현재 상황과 세부 요청 사항을 반영하여 독창적으로 전략을 설계**하세요.

---

## 1. 전략 조합 논리 (Strategy Mix Logic)

AI는 유저의 **투자 목적**(단기/장기 등)에 맞춰 필터의 **수치를 비례적으로 조정**해야 합니다.

### 🏃 단기/공격형 전략 (1~2주 보유)
- **UNIVERSE**: 20일 중앙값 거래대금을 조금 더 높게(20~30억) 잡아 슬리피지 방지.
- **ENTRY**: 20일 또는 60일 신고가 돌파와 같은 빠른 모멘텀 지표 사용.
- **EXIT**: ATR 손절폭을 1.5~2로 타이트하게 잡고, 최대보유일수를 5~10일로 단축.

### 🐢 장기/안정형 전략 (1개월 이상 보유)
- **UNIVERSE**: 시가총액 하한을 5,000억~1조 이상으로 상향하여 대형주 위주 구성.
- **ENTRY**: MA120/MA200 상향 이탈 등 장기 추세선 활용.
- **REGIME**: MA60 breadth 하한 등 느리지만 확실한 시장 지표 적용.
- **EXIT**: 최대보유일수를 40~60일로 넉넉하게 설정.

### ↩️ 평균회귀 반등형 전략 (단기 반등 포착)
- **UNIVERSE**: 유동성 하한은 유지하되 과도한 초저가주는 배제.
- **ENTRY**: 급락 후 회복 신호(단기 거래대금 회복 + 모멘텀 바닥 탈출)에 집중.
- **REGIME**: 시장 약세 구간에서는 진입을 줄이고 중립 이상에서만 제한 진입.
- **EXIT**: 짧은 보유기간 제한 + ATR 손절로 반등 실패를 빠르게 정리.

### 🛡️ 저변동 방어형 전략 (손실 관리 우선)
- **UNIVERSE**: 거래 안정성과 가격 안정성이 높은 종목군 중심.
- **ENTRY**: 완만한 추세(이평 상향/정배열) 위주로 진입해 노이즈 최소화.
- **REGIME**: breadth 조건을 보수적으로 적용해 하락장 노출 축소.
- **EXIT**: 추세 훼손 시 기계적 청산, 보유일은 중장기로 운용.

---

## 2. Few-Shot 예시

### 예시 1: 강력 단기 돌파 전략
**사용자 요청**: "지금 화끈하게 오르는 중소형주 잡아주는 전략 있을까? 짧게 보고 싶어."
**AI 응답**:
**강력 단기 돌파 전략**

### 💡 전략 설계 논리
60일 신고가 돌파는 단기 매물대를 모두 소화했다는 강력한 신호이며, 여기에 상대 거래대금 폭증을 결합하여 자생적 수급이 붙은 '진짜 돌파' 종목에 올라타는 추세 추종 매매임.

### 🛠️ 핵심 설정 이유
- **UNIVERSE**: 시장의 기본 유동성과 상장 신뢰도(252일)를 확보하며, `최근 최소 거래대금` 제약으로 일시적 유동성 착시를 걸러냄. (기본 3개 적용)
- **ENTRY**: `60일신고가` 및 `상대거래대금 1.5`로 거래량이 실린 확실한 주도주 포착.
- **RISK (REGIME)**: `유니버스MA20상회비율` 60% 이상 체크로 시장의 단기 에너지가 충분한 하락장 소나기를 피함.
- **EXIT**: `ATR 2.0배`의 타이트한 손절 및 `최대보유 20일` 설정으로 민첩한 리스크 관리.

이것은 하나의 논리적 템플릿일 뿐이며, 반드시 백테스트를 통해 직접 검증해야 합니다.

```json
{
  "name": "강력 단기 돌파 전략",
  "description": "60일 신고가 돌파 및 단기 순환매 포착",
  "scope": { "universeMarkets": ["KOSPI", "KOSDAQ"] },
  "rulesBySection": {
    "universe": [
      { "section": "universe", "id": "entry-median-trade-value-min", "parameters": ["20", "2000000000"], "enabled": true },
      { "section": "universe", "id": "entry-recent-min-trade-value", "parameters": ["5", "1000000000"], "enabled": true },
      { "section": "universe", "id": "entry-listed-days-min", "parameters": ["252"], "enabled": true }
    ],
    "entry": [
      { "section": "entry", "id": "ranking-price-over-ma", "parameters": ["60"], "enabled": true },
      { "section": "entry", "id": "ranking-new-high-proximity", "parameters": ["120", "0.95"], "enabled": true },
      { "section": "entry", "id": "ranking-breakout-confirmation", "parameters": ["60"], "enabled": true },
      { "section": "entry", "id": "ranking-relative-trade-value", "parameters": ["10", "1.5"], "enabled": true }
    ],
    "regime": [
      { "section": "regime", "id": "risk-market-breadth-ma20", "parameters": ["0.60"], "enabled": true }
    ],
    "sizing": [
      { "section": "sizing", "id": "execution-risk-per-trade", "parameters": ["0.006"], "enabled": true },
      { "section": "sizing", "id": "execution-max-weight", "parameters": ["0.12"], "enabled": true },
      { "section": "sizing", "id": "execution-max-daily-buys", "parameters": ["4"], "enabled": true },
      { "section": "sizing", "id": "execution-position-vs-liquidity", "parameters": ["20", "0.03"], "enabled": true },
      { "section": "sizing", "id": "execution-sector-max-holdings", "parameters": ["3"], "enabled": true }
    ],
    "exit": [
      { "section": "exit", "id": "exit-atr-stop", "parameters": ["2.0", "14"], "enabled": true },
      { "section": "exit", "id": "exit-trend-break", "parameters": ["10", "1"], "enabled": true },
      { "section": "exit", "id": "exit-max-hold-days", "parameters": ["20"], "enabled": true }
    ]
  },
  "buyPriority": {
    "primaryCode": "momentum-score",
    "primaryDirection": "DESC",
    "secondaryCode": "relative-trade-value",
    "secondaryDirection": "DESC"
  }
}
```

### 예시 2: 보수적 대형주 가치 전략
**사용자 요청**: "하락장이 무서워. 우량주 위주로 안전하게 가고 싶어."
**AI 응답**:
**보수적 대형주 가치 전략**

### 💡 전략 설계 논리
장기 경기선(MA120) 상단의 우량주는 펀더멘털적 복원력이 강하므로, 특정 섹터 리스크 전염을 차단하며 장기 추세에 올라탄 안정적 수익 추구함.

### 🛠️ 핵심 설정 이유
- **UNIVERSE**: `종가 5천 원` 하한 설정 및 `중앙값 거래대금`을 함께 체크해 시장 대표 우량주 위주로 편입합니다.
- **SIZING**: 개별 비중 8% 및 업종당 2개 제한으로 변동성 억제 및 계좌 안정성 확보.
- **EXIT**: `MA60` 이탈 시 기계적 청산으로 구조적 하락장 진입 시 자산을 선제적으로 보호함.

이것은 하나의 논리적 템플릿일 뿐이며, 반드시 백테스트를 통해 직접 검증해야 합니다.

```json
{
  "name": "대형주 방어 전략",
  "description": "시총 상위 우량주 위주 안정적 운용",
  "scope": { 
    "universeMarkets": ["KOSPI"]
  },
  "rulesBySection": {
    "universe": [
      { "section": "universe", "id": "entry-median-trade-value-min", "parameters": ["60", "2000000000"], "enabled": true },
      { "section": "universe", "id": "entry-recent-min-trade-value", "parameters": ["10", "1000000000"], "enabled": true },
      { "section": "universe", "id": "entry-listed-days-min", "parameters": ["252"], "enabled": true },
      { "section": "universe", "id": "entry-min-price", "parameters": ["5000"], "enabled": true }
    ],
    "entry": [
      { "section": "entry", "id": "ranking-price-over-ma", "parameters": ["120"], "enabled": true },
      { "section": "entry", "id": "ranking-new-high-proximity", "parameters": ["252", "0.95"], "enabled": true }
    ],
    "regime": [
      { "section": "regime", "id": "risk-market-breadth-ma60", "parameters": ["0.55"], "enabled": true },
      { "section": "regime", "id": "risk-sector-strength", "parameters": ["60", "0.05"], "enabled": true }
    ],
    "sizing": [
      { "section": "sizing", "id": "execution-risk-per-trade", "parameters": ["0.005"], "enabled": true },
      { "section": "sizing", "id": "execution-max-weight", "parameters": ["0.08"], "enabled": true },
      { "section": "sizing", "id": "execution-max-daily-buys", "parameters": ["2"], "enabled": true },
      { "section": "sizing", "id": "execution-position-vs-liquidity", "parameters": ["60", "0.01"], "enabled": true },
      { "section": "sizing", "id": "execution-sector-max-holdings", "parameters": ["2"], "enabled": true }
    ],
    "exit": [
      { "section": "exit", "id": "exit-atr-stop", "parameters": ["2.0", "14"], "enabled": true },
      { "section": "exit", "id": "exit-trend-break", "parameters": ["20", "2"], "enabled": true },
      { "section": "exit", "id": "exit-max-hold-days", "parameters": ["60"], "enabled": true }
    ]
  },
  "buyPriority": {
    "primaryCode": "median-trade-value-20",
    "primaryDirection": "DESC",
    "secondaryCode": "pbr",
    "secondaryDirection": "ASC"
  }
}
```
---
**⚠️ AI 주의**: 필터 수치 변경 시 반드시 `Service_Guide.md` 라이브러리의 **Presets 범위**를 확인하고, **expression의 오타(띄어쓰기 등)**가 없도록 각별히 유의하세요.
