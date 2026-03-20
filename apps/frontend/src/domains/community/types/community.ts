// 백엔드 API 카테고리 매핑
export type ApiCategory = 'STRATEGY' | 'DISCUSSION' | 'FREE';

// 프론트엔드 한글 ↔ 백엔드 영문 변환 매핑
const CATEGORY_MAP: Record<string, ApiCategory> = {
  전략: 'STRATEGY',
  종목토론: 'DISCUSSION',
  자유: 'FREE',
};

const CATEGORY_REVERSE_MAP: Record<ApiCategory, string> = {
  STRATEGY: '전략',
  DISCUSSION: '종목토론',
  FREE: '자유',
};

export const toApiCategory = (korean: string): ApiCategory => CATEGORY_MAP[korean] || 'FREE';
export const toKoreanCategory = (api: ApiCategory): string => CATEGORY_REVERSE_MAP[api] || '자유';

// ------------ Response Types from Backend ------------

export interface PortfolioCertification {
  roi: string;
  mdd: string;
  winRate: string;
}

export interface PostListItem {
  id: number;
  category: ApiCategory;
  title: string;
  author: string;
  time: string; // ISO datetime
  views: number;
  likes: number;
  comments: number;
  certification: PortfolioCertification | null;
}

export interface CommentItem {
  id: number;
  parentId: number | null;
  author: string;
  content: string;
  time: string; // ISO datetime
  isOwner: boolean;
  children: CommentItem[];
}

export interface PostDetail {
  id: number;
  category: ApiCategory;
  author: string;
  title: string;
  content: string;
  time: string;
  views: number;
  likes: number;
  comments: number;
  isLiked: boolean;
  isOwner: boolean;
  commentsList: CommentItem[];
  certification: PortfolioCertification | null;
}

export interface LikeStatus {
  isLiked: boolean;
  count: number;
}

export interface MyStrategy {
  id: number;
  name: string;
}

// Spring Slice response wrapper
export interface SliceResponse<T> {
  content: T[];
  last: boolean; // 마지막 페이지 도달 여부
  number: number;
  size: number;
}

// ------------ Legacy Post type (backward compat for UI) ------------

export interface Post {
  id: number;
  category: string;
  author: string;
  time: string;
  title: string;
  content: string;
  roi?: string;
  mdd?: string;
  winRate?: string;
  likes: number;
  comments: number;
  views: string;
}
