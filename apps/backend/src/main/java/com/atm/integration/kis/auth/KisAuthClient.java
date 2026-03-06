package com.atm.integration.kis.auth;

import com.atm.integration.kis.auth.dto.KisTokenResponse;
import com.atm.integration.kis.config.KisProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class KisAuthClient {

    private final KisProperties kisProperties;
    private final RestClient restClient;

    public KisTokenResponse issueToken() {
        Map<String, String> body = Map.of(
                "grant_type", "client_credentials",
                "appkey", kisProperties.getKey(),
                "appsecret", kisProperties.getSecret());

        return restClient.post()
                .uri(kisProperties.getBaseUrl() + "/oauth2/tokenP")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(KisTokenResponse.class);
    }
}