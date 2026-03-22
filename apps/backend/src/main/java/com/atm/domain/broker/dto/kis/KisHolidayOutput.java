package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS chk-holiday output 항목 */
public record KisHolidayOutput(
        @JsonProperty("bass_dt") String baseDate,
        @JsonProperty("opnd_yn") String marketOpenYn
) {
}
