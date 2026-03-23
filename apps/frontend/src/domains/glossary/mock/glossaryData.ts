import { GlossaryTerm } from '../types/glossary';

export const glossaryTerms: GlossaryTerm[] = [
  // ── 기본 개념 (5) ──
  {
    id: 'stock',
    nameKo: '주식',
    nameEn: 'Stock',
    category: '기본 개념',
    description:
      '기업의 소유권을 나타내는 증권입니다. 주식을 보유하면 해당 기업의 일부를 소유하게 되며, 배당금을 받거나 주주총회에서 의결권을 행사할 수 있습니다.',
    definition:
      '기업이 자본을 조달하기 위해 발행하는 유가증권으로, 보유자에게 기업 소유권의 일부를 부여합니다. 주주는 배당금과 의결권을 갖게 됩니다.',
    example: '삼성전자 주식 100주를 보유하면 삼성전자의 0.000001%를 소유하게 됩니다.',
    relatedTermIds: ['market-cap', 'dividend', 'per'],
  },
  {
    id: 'market-cap',
    nameKo: '시가총액',
    nameEn: 'Market Cap',
    category: '기본 개념',
    description:
      '기업의 전체 가치를 나타내는 지표로, 현재 주가에 발행주식수를 곱한 값입니다. 기업의 규모를 비교할 때 주로 사용됩니다.',
    definition:
      '상장 기업의 모든 발행 주식의 시장 가치 합계입니다. 시가총액 = 현재 주가 × 총 발행주식수로 계산합니다.',
    example: '주가가 70,000원이고 발행주식수가 60억 주라면, 시가총액은 약 420조 원입니다.',
    relatedTermIds: ['stock', 'per', 'pbr'],
  },
  {
    id: 'dividend',
    nameKo: '배당금',
    nameEn: 'Dividend',
    category: '기본 개념',
    description:
      '기업이 이익의 일부를 주주들에게 분배하는 금액입니다. 보통 분기별 또는 연간으로 지급되며, 배당수익률로 투자 매력도를 평가합니다.',
    definition:
      '기업이 영업 이익 중 일부를 주주에게 현금 또는 주식으로 배분하는 것을 말합니다. 배당수익률 = 주당 배당금 / 주가 × 100%입니다.',
    example: '연간 배당금이 주당 1,500원이고 주가가 50,000원이면 배당수익률은 3%입니다.',
    relatedTermIds: ['stock', 'market-cap'],
  },
  {
    id: 'per',
    nameKo: 'PER',
    nameEn: 'Price to Earnings Ratio',
    category: '기본 개념',
    description:
      '주가를 주당순이익(EPS)으로 나눈 값으로, 기업의 수익 대비 주가가 얼마나 비싼지를 나타냅니다. PER이 낮을수록 저평가, 높을수록 고평가로 해석할 수 있습니다.',
    definition:
      '주가수익비율로, 주가를 1주당 순이익으로 나누어 계산합니다. 투자금 회수에 걸리는 예상 기간을 나타내는 밸류에이션 지표입니다.',
    example:
      'PER이 10이라면, 현재 수익 수준이 유지될 때 투자원금을 회수하는 데 10년이 걸린다는 의미입니다.',
    relatedTermIds: ['pbr', 'stock', 'market-cap'],
  },
  {
    id: 'pbr',
    nameKo: 'PBR',
    nameEn: 'Price to Book Ratio',
    category: '기본 개념',
    description:
      '주가를 주당순자산(BPS)으로 나눈 값으로, 기업의 자산 대비 주가 수준을 나타냅니다. PBR 1 미만이면 자산가치보다 주가가 낮다는 의미입니다.',
    definition:
      '주가순자산비율로, 기업의 순자산(자본) 대비 시장에서 평가하는 가격의 비율입니다. PBR = 주가 / 주당순자산(BPS)으로 계산합니다.',
    example: 'PBR이 0.8이면 주가가 순자산가치의 80% 수준이므로 저평가 가능성이 있습니다.',
    relatedTermIds: ['per', 'market-cap', 'stock'],
  },

  // ── 거래 (5) ──
  {
    id: 'buy',
    nameKo: '매수',
    nameEn: 'Buy',
    category: '거래',
    description:
      '주식을 구매하는 행위입니다. 주가가 상승할 것으로 예상할 때 매수하여 이익을 얻고자 합니다.',
    definition:
      '유가증권이나 자산을 시장에서 구입하는 거래 행위입니다. 매수 주문 시 지정가 또는 시장가로 주문할 수 있습니다.',
    example: '삼성전자 주가가 65,000원일 때 100주를 매수하면 총 650만 원이 필요합니다.',
    relatedTermIds: ['sell', 'stop-loss', 'trade-value'],
  },
  {
    id: 'sell',
    nameKo: '매도',
    nameEn: 'Sell',
    category: '거래',
    description:
      '보유 중인 주식을 판매하는 행위입니다. 이익 실현 또는 손실 제한을 위해 매도합니다.',
    definition:
      '보유하고 있는 유가증권이나 자산을 시장에서 매각하는 거래 행위입니다. 수익 실현 또는 리스크 관리 목적으로 실행합니다.',
    example: '65,000원에 매수한 주식을 72,000원에 매도하면 주당 7,000원의 수익이 발생합니다.',
    relatedTermIds: ['buy', 'stop-loss', 'exit-condition'],
  },
  {
    id: 'stop-loss',
    nameKo: '손절',
    nameEn: 'Stop Loss',
    category: '거래',
    description:
      '손실이 일정 수준에 도달했을 때 추가 손실을 막기 위해 주식을 매도하는 것입니다. 리스크 관리의 핵심 전략입니다.',
    definition:
      '미리 정한 가격 수준에서 자동으로 매도 주문을 실행하여 더 큰 손실을 방지하는 기법입니다. ATR 기반 손절 등 다양한 방법이 있습니다.',
    example:
      'ATR 기반 손절: 손절폭 = 2.2 × ATR14로 설정하면 변동성에 비례한 손절폭을 사용해 종목별 노이즈를 반영합니다.',
    relatedTermIds: ['atr', 'exit-condition', 'risk-management'],
  },
  {
    id: 'trade-value',
    nameKo: '거래대금',
    nameEn: 'Trade Value',
    category: '거래',
    description:
      '일정 기간 동안 거래된 주식의 총 금액입니다. 유동성을 측정하는 핵심 지표로, 거래대금이 높을수록 매매가 원활합니다.',
    definition:
      '특정 기간 동안 체결된 모든 거래의 금액 합계입니다. 거래대금 = 거래량 × 체결가격으로 계산됩니다. 중앙값 거래대금은 하루만 튄 거래대금을 보정합니다.',
    example: '중앙값 거래대금 하한을 10억 원으로 설정하면 유동성이 안정적인 종목만 필터링합니다.',
    relatedTermIds: ['buy', 'sell', 'relative-trade-value'],
  },
  {
    id: 'relative-trade-value',
    nameKo: '상대 거래대금',
    nameEn: 'Relative Trade Value',
    category: '거래',
    description:
      '최근 거래대금을 평소 거래대금 대비 비율로 나타낸 것입니다. 평소보다 거래대금이 붙는 종목만 선택해 힘 없는 돌파를 줄입니다.',
    definition:
      '특정 기간의 평균 거래대금 대비 현재 거래대금의 비율입니다. 상대 거래대금이 1.0보다 크면 평소보다 활발하게 거래되고 있음을 의미합니다.',
    example:
      '상대거래대금20 >= 1.2로 설정하면 최근 20일 평균 대비 120% 이상 거래대금이 실린 종목만 선택합니다.',
    relatedTermIds: ['trade-value', 'buy', 'momentum'],
  },

  // ── 분석 (5) ──
  {
    id: 'moving-average',
    nameKo: '이동평균',
    nameEn: 'Moving Average (MA)',
    category: '분석',
    description:
      '일정 기간 동안의 주가 평균값을 연결한 선으로, 추세의 방향과 강도를 파악하는 데 사용됩니다. MA20(단기), MA60(중기), MA120(장기) 등이 있습니다.',
    definition:
      '특정 기간(n일)의 종가 평균을 매일 계산하여 연결한 기술적 지표입니다. 단기-중기 정배열(MA20 > MA60)은 상승 추세를 확인하는 기본 신호입니다.',
    example:
      '종가 > MA60 조건을 사용하면 현재 가격이 60일 이동평균보다 위에 있는(중기 상승 추세인) 종목만 진입 후보로 봅니다.',
    relatedTermIds: ['golden-cross', 'momentum', 'trend-exit'],
  },
  {
    id: 'momentum',
    nameKo: '모멘텀',
    nameEn: 'Momentum',
    category: '분석',
    description:
      '가격 추세와 상대 강도를 반영한 점수입니다. 모멘텀이 강한 종목은 기존 추세가 지속될 가능성이 높습니다.',
    definition:
      '가격의 변화 속도와 방향성을 측정하는 지표입니다. 모멘텀 점수 = (20일 수익률×0.5) + (60일 수익률×0.3) + (120일 수익률×0.2)로 계산합니다.',
    example: '모멘텀 점수 >= 60으로 설정하면 상위 구간의 종목만 진입 후보로 제한합니다.',
    relatedTermIds: ['moving-average', 'new-high', 'breakout'],
  },
  {
    id: 'atr',
    nameKo: 'ATR',
    nameEn: 'Average True Range',
    category: '분석',
    description:
      '일정 기간 동안의 평균 실제 변동폭을 나타내는 지표입니다. 변동성에 비례한 손절폭을 설정하는 데 핵심적으로 사용됩니다.',
    definition:
      'True Range(당일 고가-저가, |고가-전일종가|, |저가-전일종가| 중 최댓값)의 일정 기간 평균입니다. 변동성이 큰 종목은 ATR이 높습니다.',
    example:
      '손절폭 = 2.2 × ATR14로 설정하면 ATR의 2.2배를 손절 기준으로 사용하여 종목별 변동성을 반영합니다.',
    relatedTermIds: ['stop-loss', 'risk-management', 'volatility'],
  },
  {
    id: 'new-high',
    nameKo: '신고가 근접도',
    nameEn: 'New High Proximity',
    category: '분석',
    description:
      '장기 신고가에 가까운 정도를 나타내는 지표입니다. 신고가에 가까운 종목만 선택해 강한 추세를 우선합니다.',
    definition:
      '현재 종가가 일정 기간(120일, 252일 등) 최고가에 얼마나 근접한지를 0~1 비율로 나타냅니다. 1에 가까울수록 신고가에 근접한 상태입니다.',
    example: '120일 신고가 근접도 >= 0.95이면 최근 120일 최고가의 95% 이상인 종목만 필터링합니다.',
    relatedTermIds: ['breakout', 'momentum', 'moving-average'],
  },
  {
    id: 'breakout',
    nameKo: '돌파',
    nameEn: 'Breakout',
    category: '분석',
    description:
      '주가가 일정 기간의 최고가를 넘어서는 현상입니다. 신고가 돌파는 강한 상승 신호로 해석됩니다.',
    definition:
      '저항선, 지지선, 또는 일정 기간 신고가를 상향 돌파하는 것을 말합니다. 돌파 강도는 최근 신고가 돌파 폭이 큰 정도를 측정합니다.',
    example:
      '60일 신고가 돌파 = 1 조건을 사용하면 최근 60일 최고가를 돌파한 종목만 진입 대상으로 제한합니다.',
    relatedTermIds: ['new-high', 'momentum', 'relative-trade-value'],
  },

  // ── 캔들 패턴 (4) ──
  {
    id: 'red-candle',
    nameKo: '음봉',
    nameEn: 'Red Candle',
    category: '캔들 패턴',
    description: '종가가 시가보다 낮을 때 형성되는 캔들로, 매도세가 우세함을 나타냅니다.',
    definition:
      '캔들차트에서 종가가 시가보다 낮을 때 생기는 빨간색(또는 채워진) 봉입니다. 해당 기간 동안 가격이 하락했음을 의미합니다.',
    example: '연속 음봉이 나타나면 매도 압력이 지속되고 있으므로 추가 하락 가능성에 주의합니다.',
    relatedTermIds: ['doji', 'hammer', 'golden-cross'],
  },
  {
    id: 'hammer',
    nameKo: '망치형',
    nameEn: 'Hammer',
    category: '캔들 패턴',
    description:
      '긴 아래꼬리와 작은 몸통을 가진 캔들로, 하락 추세에서 나타나면 반전 신호로 해석됩니다.',
    definition:
      '작은 실체와 긴 하부 그림자(아래꼬리)를 가진 캔들 패턴입니다. 하락 추세 말기에 출현하면 매수세 유입 가능성을 시사합니다.',
    example:
      '연속 하락 후 긴 아래꼬리의 망치형이 나타나면 저점 근처에서 매수세가 유입되었음을 의미합니다.',
    relatedTermIds: ['red-candle', 'doji', 'moving-average'],
  },
  {
    id: 'doji',
    nameKo: '도지',
    nameEn: 'Doji',
    category: '캔들 패턴',
    description:
      '시가와 종가가 거의 같아 몸통이 거의 없는 캔들입니다. 추세 전환의 신호로 해석될 수 있습니다.',
    definition:
      '시가와 종가가 동일하거나 거의 유사하여 실체가 매우 작은 캔들 패턴입니다. 매수세와 매도세가 균형을 이루고 있음을 나타냅니다.',
    example:
      '상승 추세 끝에서 도지가 나타나면 추세의 힘이 약해지고 있다는 경고 신호일 수 있습니다.',
    relatedTermIds: ['red-candle', 'hammer', 'breakout'],
  },
  {
    id: 'golden-cross',
    nameKo: '골든크로스',
    nameEn: 'Golden Cross',
    category: '캔들 패턴',
    description:
      '단기 이동평균선이 장기 이동평균선을 아래에서 위로 교차하는 현상으로, 상승 추세 전환 신호입니다.',
    definition:
      '단기 이동평균(예: 20일)이 장기 이동평균(예: 60일)을 상향 돌파하는 기술적 패턴입니다. 반대로 하향 돌파하면 데드크로스라 합니다.',
    example:
      'MA20 > MA60 정배열 조건은 골든크로스 이후 상태를 유지하는 종목만 선택하는 데 사용됩니다.',
    relatedTermIds: ['moving-average', 'momentum', 'breakout'],
  },

  // ── 포트폴리오 (5) ──
  {
    id: 'mdd',
    nameKo: 'MDD',
    nameEn: 'Maximum Drawdown',
    category: '포트폴리오',
    description:
      '투자 기간 중 고점에서 저점까지의 최대 하락폭입니다. 전략의 리스크를 평가하는 핵심 지표입니다.',
    definition:
      '특정 기간 동안 포트폴리오 가치가 최고점에서 최저점까지 가장 크게 하락한 비율입니다. MDD가 낮을수록 위험 관리가 잘 된 전략입니다.',
    example: 'MDD가 -15%라면 최고점 대비 최저점이 15% 하락한 적이 있다는 것을 의미합니다.',
    relatedTermIds: ['sharpe-ratio', 'risk-management', 'rebalancing'],
  },
  {
    id: 'sharpe-ratio',
    nameKo: '샤프비율',
    nameEn: 'Sharpe Ratio',
    category: '포트폴리오',
    description:
      '위험 대비 초과수익률을 나타내는 지표입니다. 1 이상이면 양호, 2 이상이면 우수한 것으로 평가합니다.',
    definition:
      '(포트폴리오 수익률 - 무위험 수익률) / 수익률의 표준편차로 계산합니다. 같은 수익률이라면 변동성이 낮을수록 샤프비율이 높습니다.',
    example: '연 수익률 15%, 무위험 수익률 3%, 변동성 10%이면 샤프비율은 (15-3)/10 = 1.2입니다.',
    relatedTermIds: ['mdd', 'win-rate', 'backtest'],
  },
  {
    id: 'rebalancing',
    nameKo: '리밸런싱',
    nameEn: 'Rebalancing',
    category: '포트폴리오',
    description:
      '포트폴리오의 자산 비중을 목표 비율로 재조정하는 것입니다. 정기적 리밸런싱으로 리스크를 관리합니다.',
    definition:
      '시간이 지남에 따라 변화한 자산 배분 비율을 원래 설정한 목표 비중으로 되돌리는 과정입니다. 리밸런싱 회차당 신규 진입 종목 수를 제한하여 관리합니다.',
    example: '리밸런싱 한 번에 신규 진입 가능한 종목 수를 3개로 제한하면 과도한 매매를 방지합니다.',
    relatedTermIds: ['risk-management', 'mdd', 'exit-condition'],
  },
  {
    id: 'win-rate',
    nameKo: '승률',
    nameEn: 'Win Rate',
    category: '포트폴리오',
    description:
      '전체 거래 중 수익을 낸 거래의 비율입니다. 손익비와 함께 전략의 수익성을 평가합니다.',
    definition:
      '총 거래 횟수 중 수익이 발생한 거래의 비율(%)입니다. 승률이 높아도 손익비가 나쁘면 전체 수익이 낮을 수 있습니다.',
    example:
      '100번의 거래 중 60번 수익이 나면 승률은 60%입니다. 이때 손익비(평균수익/평균손실)도 함께 확인해야 합니다.',
    relatedTermIds: ['sharpe-ratio', 'backtest', 'mdd'],
  },
  {
    id: 'backtest',
    nameKo: '백테스트',
    nameEn: 'Backtest',
    category: '포트폴리오',
    description:
      '과거 데이터를 이용해 투자 전략의 성과를 검증하는 과정입니다. 전략 개발의 필수 단계입니다.',
    definition:
      '과거의 주가, 거래량 등 실제 데이터에 투자 전략을 적용하여 가상으로 매매한 결과를 분석하는 것입니다.',
    example:
      '최근 5년간 KOSPI 데이터로 백테스트를 실행하면 해당 전략의 연환산 수익률, MDD, 승률 등을 확인할 수 있습니다.',
    relatedTermIds: ['win-rate', 'mdd', 'sharpe-ratio'],
  },

  // ── 추가 용어 (전략 템플릿 기반) ──
  {
    id: 'risk-management',
    nameKo: '리스크 관리',
    nameEn: 'Risk Management',
    category: '포트폴리오',
    description:
      '투자에서 발생할 수 있는 손실을 제어하는 전략입니다. 종목당 최대 비중, 1회 손실 한도 등을 설정하여 포트폴리오를 보호합니다.',
    definition:
      '투자 리스크를 식별, 평가, 제어하는 체계적 과정입니다. 포지션 사이징, 손절 설정, 업종 분산 등 다양한 기법을 포함합니다.',
    example:
      '1회 리스크 비중을 0.5%로 설정하면 한 종목에서의 예상 최대 손실이 계좌의 0.5%로 제한됩니다.',
    relatedTermIds: ['stop-loss', 'mdd', 'atr'],
  },
  {
    id: 'exit-condition',
    nameKo: '청산 조건',
    nameEn: 'Exit Condition',
    category: '거래',
    description:
      '보유 중인 포지션을 매도하는 기준 조건입니다. ATR 손절, 추세 이탈, 보유기간 제한 등이 있습니다.',
    definition:
      '포지션을 종료(매도)하기 위한 사전 정의된 규칙입니다. 기계적 청산으로 감정적 판단을 배제하고 일관된 리스크 관리를 합니다.',
    example:
      '종가 < MA20 (2일 연속) 조건은 단기 추세 이탈이 확인되면 기계적으로 청산하는 규칙입니다.',
    relatedTermIds: ['stop-loss', 'sell', 'moving-average'],
  },
  {
    id: 'trend-exit',
    nameKo: '추세 이탈',
    nameEn: 'Trend Break',
    category: '분석',
    description:
      '주가가 이동평균선을 하향 돌파하는 현상입니다. 단기 추세 이탈이 확인되면 보유 포지션을 청산하는 기준으로 사용됩니다.',
    definition:
      '주가가 기준 이동평균선(MA20 등) 아래로 일정 기간(연속 2일 등) 내려가는 것을 말합니다. 상승 추세가 끝났음을 시사합니다.',
    example: '종가가 MA20 아래로 2일 연속 머무르면 추세 이탈로 판단하고 해당 포지션을 매도합니다.',
    relatedTermIds: ['moving-average', 'exit-condition', 'stop-loss'],
  },
  {
    id: 'market-breadth',
    nameKo: '시장 breadth',
    nameEn: 'Market Breadth',
    category: '분석',
    description:
      '시장 전체에서 상승 종목의 비율을 측정하는 지표입니다. 유니버스 내 MA60 상회 비율로 시장 건강도를 확인합니다.',
    definition:
      '전체 종목 중 특정 조건(이동평균 상회 등)을 충족하는 종목의 비율입니다. breadth가 넓을수록 많은 종목이 상승에 참여하고 있음을 의미합니다.',
    example:
      '유니버스 MA60 상회 비율 >= 0.55이면 절반 이상의 종목이 중기 상승 추세에 있어 시장 상태가 양호합니다.',
    relatedTermIds: ['moving-average', 'momentum', 'new-high'],
  },
  {
    id: 'volatility',
    nameKo: '변동성',
    nameEn: 'Volatility',
    category: '분석',
    description:
      '주가의 가격 변동 정도를 나타내는 지표입니다. 변동성이 높은 종목은 큰 수익 가능성과 함께 큰 손실 위험도 가집니다.',
    definition:
      '가격 변동의 크기와 빈도를 측정합니다. 일반적으로 수익률의 표준편차로 계산하며, ATR도 변동성 지표의 일종입니다.',
    example: '변동성이 높은 종목은 ATR이 크므로, ATR 기반 손절폭도 넓게 설정됩니다.',
    relatedTermIds: ['atr', 'mdd', 'sharpe-ratio'],
  },
];
