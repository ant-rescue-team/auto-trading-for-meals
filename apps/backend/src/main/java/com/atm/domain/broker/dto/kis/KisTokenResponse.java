package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS /oauth2/tokenP 응답 */
public record KisTokenResponse(
        @JsonProperty("access_token") String accessToken,
        @JsonProperty("expires_in")   Long   expiresIn
) {}