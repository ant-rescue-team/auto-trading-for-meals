export type GlossaryLevel = 'beginner' | 'intermediate' | 'advanced';

export type GlossaryCategory =
  | '전체'
  | '시장 기초'
  | '매매'
  | '가치 지표'
  | '기술적 지표'
  | '포트폴리오 관리'
  | '전략';

export interface GlossaryExample {
  situation: string;
  explanation: string;
}

export interface GlossaryTerm {
  id: string;
  level: GlossaryLevel;
  is_guide: boolean;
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
