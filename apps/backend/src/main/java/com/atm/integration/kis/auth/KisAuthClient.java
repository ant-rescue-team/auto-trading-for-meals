package com.atm.integration.kis.auth;

import com.atm.integration.kis.auth.dto.KisTokenResponse;
import com.atm.integration.kis.auth.dto.KisApprovalResponse;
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

    public String issueApprovalKey() {
        Map<String, String> body = Map.of(
                "grant_type", "client_credentials",
                "appkey", kisProperties.getKey(),
                "secretkey", kisProperties.getSecret());

        KisApprovalResponse response = restClient.post()
                .uri(kisProperties.getBaseUrl() + "/oauth2/Approval")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(KisApprovalResponse.class);

        if (response == null || response.getApproval_key() == null || response.getApproval_key().isBlank()) {
            throw new IllegalStateException("Failed to issue KIS websocket approval key");
        }

        return response.getApproval_key();
    }
}
