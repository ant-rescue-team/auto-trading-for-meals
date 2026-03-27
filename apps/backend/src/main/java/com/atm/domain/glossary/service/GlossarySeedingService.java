package com.atm.domain.glossary.service;

import com.atm.domain.glossary.entity.Glossary;
import com.atm.domain.glossary.repository.GlossaryRepository;
import java.util.Arrays;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class GlossarySeedingService {

    private final GlossaryRepository glossaryRepository;
    private final GeminiEmbeddingClient geminiEmbeddingClient;

    /**
     * 애플리케이션 시작 시 search_vector가 NULL인 용어들의 임베딩을 생성합니다.
     * 기존 JSON 시딩 로직은 Flyway SQL 마이그레이션(V20260327140000)으로 대체되었습니다.
     */
    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void repairMissingEmbeddings() {
        List<Glossary> termsWithoutVector = glossaryRepository.findBySearchVectorIsNull();

        if (termsWithoutVector.isEmpty()) {
            log.info("모든 용어집 항목에 search_vector가 존재합니다. 임베딩 복구를 건너뜁니다.");
            return;
        }

        log.info("search_vector가 없는 용어 {}건을 발견했습니다. 임베딩을 생성합니다...", termsWithoutVector.size());

        int successCount = 0;
        for (Glossary term : termsWithoutVector) {
            try {
                String textToEmbed = buildSemanticText(term);
                float[] vectorArray = geminiEmbeddingClient.embed(textToEmbed);
                String vectorString = Arrays.toString(vectorArray);
                term.updateSearchVector(vectorString);
                glossaryRepository.save(term);
                successCount++;
            } catch (Exception e) {
                log.warn("용어 '{}' 임베딩 생성 실패: {}", term.getTermKo(), e.getMessage());
            }
        }

        log.info("임베딩 복구 완료: 총 {}건 중 {}건 성공", termsWithoutVector.size(), successCount);
    }

    private String buildSemanticText(Glossary term) {
        StringBuilder sb = new StringBuilder();
        sb.append("용어: ").append(term.getTermKo()).append(" (").append(term.getTermEn()).append(")\n");
        if (term.getAliases() != null && !term.getAliases().isEmpty()) {
            sb.append("동의어: ").append(String.join(", ", term.getAliases())).append("\n");
        }
        sb.append("요약 정의: ").append(term.getShortDefinition()).append("\n");
        sb.append("쉬운 설명: ").append(term.getEasyExplanation()).append("\n");
        sb.append("상세 설명: ").append(term.getDetailedDefinition()).append("\n");

        if (term.getSearchKeywords() != null && !term.getSearchKeywords().isEmpty()) {
            sb.append("키워드: ").append(String.join(", ", term.getSearchKeywords())).append("\n");
        }
        return sb.toString();
    }
}
