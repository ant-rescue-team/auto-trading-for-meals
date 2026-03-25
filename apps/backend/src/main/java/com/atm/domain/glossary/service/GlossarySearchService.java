package com.atm.domain.glossary.service;

import com.atm.domain.glossary.dto.GlossarySearchResponse;
import com.atm.domain.glossary.entity.Glossary;
import com.atm.domain.glossary.repository.GlossaryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class GlossarySearchService {

    private final GlossaryRepository glossaryRepository;
    private final GeminiEmbeddingClient geminiEmbeddingClient;

    private static final int RRF_K = 60; // Standard RRF constant

    public List<GlossarySearchResponse> search(String query, int limit) {
        log.info("Searching glossary for query: '{}'", query);

        // 1. Keyword Search via pg_trgm
        List<Glossary> keywordResults = glossaryRepository.searchByKeywordTrgm(query, limit * 2);

        // 2. Semantic Search via Vector Embeddings
        String queryVectorStr =  getEmbeddingVectorString(query);
        List<Glossary> semanticResults = glossaryRepository.searchByVectorDistance(queryVectorStr, limit * 2);

        // 3. Reciprocal Rank Fusion (RRF)
        Map<String, Double> rrfScores = new HashMap<>();
        Map<String, Glossary> entityMap = new HashMap<>();

        // Add scores from keyword results
        for (int i = 0; i < keywordResults.size(); i++) {
            Glossary doc = keywordResults.get(i);
            entityMap.put(doc.getId(), doc);
            double score = 1.0 / (RRF_K + i + 1); // 1-based rank
            rrfScores.merge(doc.getId(), score, Double::sum);
        }

        // Add scores from semantic results
        for (int i = 0; i < semanticResults.size(); i++) {
            Glossary doc = semanticResults.get(i);
            entityMap.putIfAbsent(doc.getId(), doc);
            double score = 1.0 / (RRF_K + i + 1);
            rrfScores.merge(doc.getId(), score, Double::sum);
        }

        // 4. Sort by highest RRF score and return top 'limit'
        return rrfScores.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                .limit(limit)
                .map(entry -> GlossarySearchResponse.fromEntity(entityMap.get(entry.getKey()), entry.getValue()))
                .collect(Collectors.toList());
    }

    private String getEmbeddingVectorString(String text) {
        float[] vector = geminiEmbeddingClient.embed(text);
        
        // Convert to Postgres vector string format e.g., "[0.1, 0.2, ...]"
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < vector.length; i++) {
            sb.append(vector[i]);
            if (i < vector.length - 1) {
                sb.append(",");
            }
        }
        sb.append("]");
        return sb.toString();
    }

    /**
     * Get all glossary terms.
     */
    public List<GlossarySearchResponse> getAll() {
        return glossaryRepository.findAll().stream()
                .sorted(Comparator.comparingInt(Glossary::getSortOrder))
                .map(glossary -> GlossarySearchResponse.fromEntity(glossary, 0.0))
                .collect(Collectors.toList());
    }
}
