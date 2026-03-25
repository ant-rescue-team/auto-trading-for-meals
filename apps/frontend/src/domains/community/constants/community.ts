export const TABS = ['전체', '전략', '종목토론', '자유'];
export const SUB_TABS = ['전체', '질문', '잡담', '정보', '개별종목'];

export const COMMUNITY_STRATEGIES = [
  { title: '이동평균 크로스', return: '+18.5%', type: 'positive' },
  { title: 'RSI 반전 매매', return: '+12.3%', type: 'positive' },
  { title: '볼린저밴드 돌파', return: '-3.2%', type: 'negative' },
  { title: 'MACD 다이버전스', return: '+8.7%', type: 'positive' },
  { title: '거래량 급등 추격', return: '+22.1%', type: 'positive' },
];

// 프론트 한글 → 백엔드 영문 카테고리 매핑
export const CATEGORY_TO_API: Record<string, string> = {
  전략: 'STRATEGY',
  종목토론: 'DISCUSSION',
  자유: 'FREE',
};

export const API_TO_CATEGORY: Record<string, string> = {
  STRATEGY: '전략',
  DISCUSSION: '종목토론',
  FREE: '자유',
};
