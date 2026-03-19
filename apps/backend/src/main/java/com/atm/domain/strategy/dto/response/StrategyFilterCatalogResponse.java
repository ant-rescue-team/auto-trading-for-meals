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
public class StrategyFilterCatalogResponse {

    @Builder.Default
    int schemaVersion = 1;

    @Builder.Default
    List<StrategyFilterSectionPolicyItem> sectionPolicies = new ArrayList<>();

    @Builder.Default
    List<StrategyFilterTemplateItem> templates = new ArrayList<>();
}
