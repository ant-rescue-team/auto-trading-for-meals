package com.atm.domain.strategy.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Builder;
import lombok.Value;
import lombok.extern.jackson.Jacksonized;

import java.util.ArrayList;
import java.util.List;

@Value
@Builder
@Jacksonized
@JsonIgnoreProperties(ignoreUnknown = true)
public class StrategyBuyPriorityCatalogResponse {

    @Builder.Default
    int schemaVersion = 1;

    @Builder.Default
    List<StrategyBuyPriorityTemplateItem> templates = new ArrayList<>();
}
