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
public class StrategyBuyPriorityTemplateItem {

    String id;
    String summaryName;
    String detailDescription;
    String metricSource;
    String defaultDirection;
    Boolean defaultPrimary;
    Boolean defaultSecondary;

    @Builder.Default
    List<String> supportedDirections = new ArrayList<>();
}
