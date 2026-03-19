package com.atm.domain.strategy.service;

import com.atm.domain.strategy.dto.response.StrategyBuyPriorityCatalogResponse;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StrategyBuyPriorityTemplateService {

    private static final String TEMPLATE_RESOURCE_PATH = "strategy/buy-priority-templates.json";

    private final ObjectMapper objectMapper;

    public StrategyBuyPriorityCatalogResponse getCatalog() {
        try (InputStream inputStream = new ClassPathResource(TEMPLATE_RESOURCE_PATH).getInputStream()) {
            return objectMapper.readValue(inputStream, new TypeReference<StrategyBuyPriorityCatalogResponse>() {});
        } catch (Exception e) {
            log.error("[StrategyBuyPriorityTemplateService] failed to load templates from {}", TEMPLATE_RESOURCE_PATH, e);
            throw new IllegalStateException("매수 우선순위 템플릿을 불러오지 못했습니다.", e);
        }
    }
}
