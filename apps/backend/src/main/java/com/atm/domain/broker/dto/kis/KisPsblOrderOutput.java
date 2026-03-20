package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS inquire-psbl-order output — 매수가능금액 */
public record KisPsblOrderOutput(
        @JsonProperty("ord_psbl_cash") String orderAvailableCash
) {}