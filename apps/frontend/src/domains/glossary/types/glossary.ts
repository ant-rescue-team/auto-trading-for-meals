export type GlossaryLevel = 'beginner' | 'intermediate' | 'advanced' | 'guide';

export type GlossaryCategory =
  | '전체'
  | '기초 및 시장'
  | '주문 및 매매'
  | '재무 및 가치 지표'
  | '차트 및 기술적 지표'
  | '포트폴리오 및 리스크 관리'
  | '전략 및 매매 로직';

export interface GlossaryExample {
  situation: string;
  explanation: string;
}

export interface GlossaryTerm {
  id: string;
  level: GlossaryLevel;
  order: number;
  term_ko: string;
  term_en: string;
  aliases: string[];
  category: Exclude<GlossaryCategory, '전체'>;
  short_definition: string;
  easy_explanation: string;
  detailed_definition: string;
  why_it_matters: string[];
  how_to_read_or_use: string[];
  examples: GlossaryExample[];
  related_terms: string[];
  cautions: string[];
  oatmeal_context: string;
  search_keywords: string[];
  formula_or_logic?: {
    type: string;
    expression: string;
  };
}
