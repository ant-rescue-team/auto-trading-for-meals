package com.atm.domain.strategy.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Builder;
import lombok.Value;
import lombok.extern.jackson.Jacksonized;

@Value
@Builder
@Jacksonized
@JsonIgnoreProperties(ignoreUnknown = true)
public class StrategyFilterSectionPolicyItem {

    String section;
    String selectionMode;
    Integer minSelectable;
    Integer maxSelectable;
}
