package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS inquire-psbl-order 전체 응답 */
public record KisPsblOrderResponse(
        @JsonProperty("rt_cd") String rtCd,
        @JsonProperty("msg_cd") String msgCd,
        @JsonProperty("msg1") String msg1,
        @JsonProperty("output") KisPsblOrderOutput output
) {}
