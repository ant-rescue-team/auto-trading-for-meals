import type { GlossaryTerm } from '../types/glossary';

import beginnerData from '../data/beginnerTerms.json';
import intermediateData from '../data/intermediateTerms.json';
import advancedData from '../data/advancedTerms.json';
import guideData from '../data/guideTerms.json';

// 초급 + 중급 + 고급 용어 통합 (가이드 제외)
export const glossaryTerms: GlossaryTerm[] = [
  ...beginnerData.terms,
  ...intermediateData.terms,
  ...advancedData.terms,
] as GlossaryTerm[];

// 가이드(필수 용어) 별도 배열
export const guideTerms: GlossaryTerm[] = guideData.terms as GlossaryTerm[];

// 전체 용어 수
export const totalTermCount = glossaryTerms.length;
export const guideTermCount = guideTerms.length;
