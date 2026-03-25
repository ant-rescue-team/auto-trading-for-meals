package com.atm.domain.glossary.service;

import com.atm.domain.glossary.dto.GlossaryRootJsonDto;
import com.atm.domain.glossary.entity.Glossary;
import com.atm.domain.glossary.repository.GlossaryRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Arrays;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class GlossarySeedingService {

    private final GlossaryRepository glossaryRepository;
    private final ObjectMapper objectMapper;
    private final ResourceLoader resourceLoader;
    private final GeminiEmbeddingClient geminiEmbeddingClient;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void seedGlossaryData() {
        boolean alreadySeeded = glossaryRepository.count() > 0;
        
        if (!alreadySeeded) {
            log.info("Starting Glossary Data Seeding...");
            seedBaseTerms();
        } else {
            log.info("Glossary base data already exists. Skipping base seeding.");
        }

        log.info("Updating Guide Terms...");
        seedGuideTerms();
    }

    private void seedBaseTerms() {
        try {
            List<String> seedFiles = List.of(
                    "classpath:db/seed/glossary/beginnerTerms.json",
                    "classpath:db/seed/glossary/intermediateTerms.json",
                    "classpath:db/seed/glossary/advancedTerms.json"
            );

            for (String filePath : seedFiles) {
                Resource resource = resourceLoader.getResource(filePath);
                if (!resource.exists()) {
                    log.warn("{} not found in classpath. Seeding skipped for this file.", filePath);
                    continue;
                }

                try (InputStream is = resource.getInputStream()) {
                    GlossaryRootJsonDto rootDto = objectMapper.readValue(is, GlossaryRootJsonDto.class);
                    
                    if (rootDto.getTerms() != null && !rootDto.getTerms().isEmpty()) {
                        List<Glossary> entities = new ArrayList<>();
                        
                        for (GlossaryRootJsonDto.TermDto termDto : rootDto.getTerms()) {
                            String textToEmbed = buildSemanticText(termDto);
                            float[] vectorArray = geminiEmbeddingClient.embed(textToEmbed);
                            String vectorString = Arrays.toString(vectorArray);

                            boolean isGuide = "guide".equals(termDto.getLevel()); // Just in case, though we separated them

                            Glossary entity = Glossary.builder()
                                    .id(termDto.getId())
                                    .level(termDto.getLevel() != null && !isGuide ? termDto.getLevel() : "advanced") // Keep base level if somehow it's guide
                                    .isGuide(isGuide)
                                    .sortOrder(termDto.getOrder())
                                    .termKo(termDto.getTermKo())
                                    .termEn(termDto.getTermEn())
                                    .aliases(termDto.getAliases())
                                    .category(termDto.getCategory())
                                    .shortDefinition(termDto.getShortDefinition())
                                    .easyExplanation(termDto.getEasyExplanation())
                                    .detailedDefinition(termDto.getDetailedDefinition())
                                    .whyItMatters(termDto.getWhyItMatters())
                                    .howToReadOrUse(termDto.getHowToReadOrUse())
                                    .examples(termDto.getExamples())
                                    .relatedTerms(termDto.getRelatedTerms())
                                    .cautions(termDto.getCautions())
                                    .oatmealContext(termDto.getOatmealContext())
                                    .searchKeywords(termDto.getSearchKeywords())
                                    .searchVector(vectorString)
                                    .build();
                            
                            entities.add(entity);
                        }
                        
                        glossaryRepository.saveAll(entities);
                        log.info("Successfully seeded {} glossary terms from {}", entities.size(), filePath);
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to seed glossary data.", e);
        }
    }

    private void seedGuideTerms() {
        try {
            Resource resource = resourceLoader.getResource("classpath:db/seed/glossary/guideTerms.json");
            if (!resource.exists()) {
                return;
            }
            try (InputStream is = resource.getInputStream()) {
                GlossaryRootJsonDto rootDto = objectMapper.readValue(is, GlossaryRootJsonDto.class);
                if (rootDto.getTerms() != null && !rootDto.getTerms().isEmpty()) {
                    List<String> guideTermKos = rootDto.getTerms().stream()
                            .map(GlossaryRootJsonDto.TermDto::getTermKo)
                            .collect(Collectors.toList());
                    
                    // Bulk update matching terms
                    glossaryRepository.updateIsGuideByTermKos(guideTermKos);
                    log.info("Successfully set is_guide=true for {} terms", guideTermKos.size());
                }
            }
        } catch (Exception e) {
            log.error("Failed to seed guide term data.", e);
        }
    }

    private String buildSemanticText(GlossaryRootJsonDto.TermDto termDto) {
        StringBuilder sb = new StringBuilder();
        sb.append("용어: ").append(termDto.getTermKo()).append(" (").append(termDto.getTermEn()).append(")\n");
        if (termDto.getAliases() != null && !termDto.getAliases().isEmpty()) {
            sb.append("동의어: ").append(String.join(", ", termDto.getAliases())).append("\n");
        }
        sb.append("요약 정의: ").append(termDto.getShortDefinition()).append("\n");
        sb.append("쉬운 설명: ").append(termDto.getEasyExplanation()).append("\n");
        sb.append("상세 설명: ").append(termDto.getDetailedDefinition()).append("\n");
        
        if (termDto.getSearchKeywords() != null && !termDto.getSearchKeywords().isEmpty()) {
            sb.append("키워드: ").append(String.join(", ", termDto.getSearchKeywords())).append("\n");
        }
        return sb.toString();
    }
}
