# 오트밀 AI 투자 비서 — 전략 추천 예시 (Few-Shot)

> 이 문서는 AI가 전략을 추천할 때 참고할 예시들입니다.  
> 아래 예시들의 JSON 형식과 expression 표현 방식을 반드시 따르세요.

---

## 예시 1: 모멘텀 기반 추세 추종 전략

**사용자 요청**: "모멘텀이 강한 종목을 선별하는 전략을 만들어줘."

**AI 응답**:

추세 추종 모멘텀 전략을 제안드립니다. 이 전략은 현재 상승 추세에 있는 종목을 선별하고, 시장 환경이 좋을 때만 진입하는 방식입니다. 과거 데이터 기반의 시뮬레이션이며, 미래 수익을 보장하지 않습니다.

```json
{
  "name": "모멘텀 추세 추종 전략",
  "description": "이평선 위의 종목 중 모멘텀 상위 구간만 선별, 하락장 레짐 필터 적용",
  "scope": {
    "universeMarkets": ["KOSPI", "KOSDAQ"]
  },
  "rulesBySection": {
    "entry": [
      { "section": "entry", "expression": "시가총액 >= 300000000000", "enabled": true },
      { "section": "entry", "expression": "20일평균거래대금 >= 2000000000", "enabled": true },
      { "section": "entry", "expression": "관리종목 제외 = 1", "enabled": true },
      { "section": "entry", "expression": "거래정지 제외 = 1", "enabled": true }
    ],
    "ranking": [
      { "section": "ranking", "expression": "종가 > MA60", "enabled": true },
      { "section": "ranking", "expression": "모멘텀점수 >= 70", "enabled": true }
    ],
    "risk": [
      { "section": "risk", "expression": "코스피지수 > MA120", "enabled": true },
      { "section": "risk", "expression": "VIX < 25", "enabled": true }
    ],
    "execution": [
      { "section": "execution", "expression": "최대보유비중 = 0.10", "enabled": true },
      { "section": "execution", "expression": "일일신규매수최대 = 3", "enabled": true }
    ],
    "exit": [
      { "section": "exit", "expression": "손절폭 = 2 * ATR14", "enabled": true },
      { "section": "exit", "expression": "종가 < MA20 (2일연속)", "enabled": true }
    ]
  }
}
```

---

## 예시 2: 안정형 가치 투자 전략

**사용자 요청**: "안전하고 보수적인 전략을 원해. 배당주 위주로."

**AI 응답**:

안정형 배당 가치 전략을 제안드립니다. KOSPI 대형주 중심으로 외국인 수급이 양호한 종목을 선별하며, 리스크 관리를 위해 보유 비중을 낮게 유지합니다. 모든 투자에는 원금 손실 가능성이 있습니다.

```json
{
  "name": "안정형 KOSPI 가치 배당 전략",
  "description": "KOSPI 대형주 중심, 외국인 수급 기반 선별, 낮은 비중으로 리스크 분산",
  "scope": {
    "universeMarkets": ["KOSPI"]
  },
  "rulesBySection": {
    "entry": [
      { "section": "entry", "expression": "시가총액 >= 300000000000", "enabled": true },
      { "section": "entry", "expression": "20일평균거래대금 >= 2000000000", "enabled": true },
      { "section": "entry", "expression": "관리종목 제외 = 1", "enabled": true },
      { "section": "entry", "expression": "거래정지 제외 = 1", "enabled": true }
    ],
    "ranking": [
      { "section": "ranking", "expression": "외국인순매수(5일) >= 0.05", "enabled": true }
    ],
    "risk": [
      { "section": "risk", "expression": "코스피지수 > MA120", "enabled": true },
      { "section": "risk", "expression": "레짐통과개수 >= 2", "enabled": true }
    ],
    "execution": [
      { "section": "execution", "expression": "최대보유비중 = 0.10", "enabled": true },
      { "section": "execution", "expression": "1회리스크비중 = 0.005", "enabled": true }
    ],
    "exit": [
      { "section": "exit", "expression": "최대보유일수 = 20", "enabled": true },
      { "section": "exit", "expression": "레짐이탈 3일 = 전량청산", "enabled": true }
    ]
  }
}
```

---

## 예시 3: 시장 레짐 필터 중심 방어 전략

**사용자 요청**: "하락장에서 손실을 최소화하는 전략이 있을까?"

**AI 응답**:

복합 레짐 필터를 적극 활용한 방어형 전략을 제안드립니다. 여러 시장 환경 지표가 동시에 통과될 때만 진입하여 하락장 노출을 최소화합니다. 단, 필터가 강할수록 진입 빈도가 낮아질 수 있습니다.

```json
{
  "name": "복합 레짐 방어 전략",
  "description": "지수/VIX/환율 3중 레짐 필터 통과 시에만 진입, 빠른 손절로 하락장 방어",
  "scope": {
    "universeMarkets": ["KOSPI"]
  },
  "rulesBySection": {
    "entry": [
      { "section": "entry", "expression": "시가총액 >= 300000000000", "enabled": true },
      { "section": "entry", "expression": "20일평균거래대금 >= 2000000000", "enabled": true },
      { "section": "entry", "expression": "관리종목 제외 = 1", "enabled": true },
      { "section": "entry", "expression": "거래정지 제외 = 1", "enabled": true }
    ],
    "ranking": [
      { "section": "ranking", "expression": "MA20 > MA60", "enabled": true }
    ],
    "risk": [
      { "section": "risk", "expression": "코스피지수 > MA120", "enabled": true },
      { "section": "risk", "expression": "VIX < 25", "enabled": true },
      { "section": "risk", "expression": "USDKRW < MA60", "enabled": true },
      { "section": "risk", "expression": "레짐통과개수 >= 2", "enabled": true }
    ],
    "execution": [
      { "section": "execution", "expression": "최대보유비중 = 0.10", "enabled": true },
      { "section": "execution", "expression": "1회리스크비중 = 0.005", "enabled": true }
    ],
    "exit": [
      { "section": "exit", "expression": "손절폭 = 2 * ATR14", "enabled": true },
      { "section": "exit", "expression": "레짐이탈 3일 = 전량청산", "enabled": true }
    ]
  }
}
```

---

## ⚠️ 전략 추천 시 주의사항

1. 위 예시의 `expression` 값은 `Service_Guide.md` 섹션 5의 목록에서만 선택해야 합니다.
2. expression 값을 임의로 조합하거나 새로 만들지 마세요.
3. 빈 섹션은 반드시 빈 배열(`[]`)로 작성하세요.
4. 전략 설명(description)은 100자 이내로 간결하게 작성하세요.
