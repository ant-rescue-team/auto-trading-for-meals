package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/** KIS inquire-balance 전체 응답 */
public record KisBalanceResponse(
        @JsonProperty("output1") List<KisBalanceOutput1> output1,
        @JsonProperty("output2") List<KisBalanceOutput2> output2
) {}