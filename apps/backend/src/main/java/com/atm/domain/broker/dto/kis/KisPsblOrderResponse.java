package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS inquire-psbl-order 전체 응답 */
public record KisPsblOrderResponse(
        @JsonProperty("output") KisPsblOrderOutput output
) {}