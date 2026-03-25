import apiClient from '../../../lib/apiClient';
import type { GlossaryTerm } from '../types/glossary';

export interface GlossarySearchResponse {
  id: string;
  level: string;
  guide: boolean;
  termKo: string;
  termEn: string;
  category: string;
  shortDefinition: string;
  easyExplanation: string;
  detailedDefinition: string;
  aliases: string[];
  searchKeywords: string[];
  relatedTerms: string[];
  whyItMatters: string[];
  howToReadOrUse: string[];
  cautions: string[];
  oatmealContext: string;
  examples: { situation: string; explanation: string }[];
  sortOrder: number;
}

export const mapToGlossaryTerm = (res: GlossarySearchResponse): GlossaryTerm => ({
  id: res.id,
  level: res.level as GlossaryTerm['level'],
  is_guide: !!res.guide,
  order: res.sortOrder || 999,
  term_ko: res.termKo,
  term_en: res.termEn,
  aliases: res.aliases || [],
  category: res.category as GlossaryTerm['category'],
  short_definition: res.shortDefinition,
  easy_explanation: res.easyExplanation,
  detailed_definition: res.detailedDefinition,
  why_it_matters: res.whyItMatters || [],
  how_to_read_or_use: res.howToReadOrUse || [],
  cautions: res.cautions || [],
  oatmeal_context: res.oatmealContext || '',
  examples: res.examples || [],
  related_terms: res.relatedTerms || [],
  search_keywords: res.searchKeywords || [],
});

export const fetchAllGlossaryTerms = async (): Promise<GlossaryTerm[]> => {
  const { data } = await apiClient.get<GlossarySearchResponse[]>('/api/v1/glossary');
  return data.map(mapToGlossaryTerm);
};

export const searchGlossaryTerms = async (
  query: string,
  limit: number = 20,
): Promise<GlossaryTerm[]> => {
  const { data } = await apiClient.get<GlossarySearchResponse[]>('/api/v1/glossary/search', {
    params: { query, limit },
  });
  return data.map(mapToGlossaryTerm);
};

export const fetchBookmarks = async (): Promise<string[]> => {
  const { data } = await apiClient.get<string[]>('/api/v1/glossary/bookmarks');
  return data;
};

export const addBookmark = async (id: string): Promise<void> => {
  await apiClient.post(`/api/v1/glossary/${id}/bookmarks`);
};

export const removeBookmark = async (id: string): Promise<void> => {
  await apiClient.delete(`/api/v1/glossary/${id}/bookmarks`);
};
