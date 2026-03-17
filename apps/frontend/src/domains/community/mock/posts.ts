import { Post } from '../types/community';

export const INITIAL_POSTS: Post[] = [
  {
    id: 1,
    category: '전략',
    author: '김투자',
    time: '2시간 전',
    title: 'AI 기반 멀티팩터 전략, 3개월 결과 공유합니다',
    content:
      '최근 3개월간 운영한 AI 기반 멀티팩터 전략의 결과를 공유합니다. 수익률은 +18.5%, 승률은 65%입니다. 변동성이 심한 장에서도 안정적인 우상향 그래프를 그리고 있습니다. 세부 포트폴리오 비중도 함께...',
    roi: '+18.5%',
    mdd: '-5.2%',
    winRate: '65%',
    likes: 128,
    comments: 3,
    views: '2,340',
  },
  {
    id: 2,
    category: '종목토론',
    author: '이씨씨',
    time: '4시간 전',
    title: '삼성전자 다음 분기 실적 예상',
    content:
      '반도체 사이클 돌아오는 거 보면 이번 분기는 좀 기대해봐도 좋을 것 같은데 의견 어떠신가요?',
    likes: 45,
    comments: 12,
    views: '1,105',
  },
  {
    id: 3,
    category: '질문',
    author: '주린이',
    time: '1일 전',
    title: '이동평균선 교차 전략 질문있습니다',
    content:
      '단기 이평선이 장기 이평선을 상향 돌파할 때 매수하는 전략 백테스트 해봤는데, MDD가 너무 높게 나오네요. 개선 방법이 있을까요?',
    roi: '-2.1%',
    mdd: '-15.4%',
    winRate: '42%',
    likes: 12,
    comments: 5,
    views: '342',
  },
];
