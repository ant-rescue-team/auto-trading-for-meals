package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/** KIS inquire-daily-ccld 전체 응답 */
public record KisCcldResponse(
        @JsonProperty("output1") List<KisCcldOutput1> output1
) {}