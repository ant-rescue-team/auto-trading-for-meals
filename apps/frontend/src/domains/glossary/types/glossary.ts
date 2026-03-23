export type GlossaryCategory = '전체' | '기본 개념' | '거래' | '분석' | '캔들 패턴' | '포트폴리오';

export interface GlossaryTerm {
  id: string;
  nameKo: string;
  nameEn: string;
  category: Exclude<GlossaryCategory, '전체'>;
  description: string;
  definition: string;
  example: string;
  relatedTermIds: string[];
}

export interface CategoryInfo {
  name: GlossaryCategory;
  icon: string;
  count: number;
}
