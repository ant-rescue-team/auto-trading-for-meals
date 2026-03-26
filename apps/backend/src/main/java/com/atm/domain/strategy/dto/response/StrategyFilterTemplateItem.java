package com.atm.domain.strategy.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Builder;
import lombok.Value;
import lombok.extern.jackson.Jacksonized;

import java.util.List;

@Value
@Builder
@Jacksonized
@JsonIgnoreProperties(ignoreUnknown = true)
public class StrategyFilterTemplateItem {

    String id;
    String section;
    String kind;
    String filterName;
    String summaryName;
    String detailDescription;
    String effectDescription;
    int parameterCount;
    String expression;
    Boolean isAdjustable;
    Boolean locked;
    Boolean defaultEnabled;
    String exclusiveGroup;
    String displayGroupId;
    String displayGroupLabel;
    String displayGroupDescription;
    List<List<String>> presets;
}
