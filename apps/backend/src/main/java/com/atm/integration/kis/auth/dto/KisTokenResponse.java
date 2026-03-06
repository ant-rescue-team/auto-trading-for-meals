package com.atm.integration.kis.auth.dto;

import lombok.Data;

@Data
public class KisTokenResponse {
    private String access_token;
    private String token_type;
    private int expires_in;
    private String access_token_token_expired;
}
