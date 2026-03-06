package com.atm.integration.kis.support;

import com.atm.integration.kis.config.KisProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class KisHeaderFactory {

    private final KisProperties kisProperties;

    public HttpHeaders create(String accessToken, String trId) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(accessToken);
        headers.set("appkey", kisProperties.getKey());
        headers.set("appsecret", kisProperties.getSecret());
        headers.set("tr_id", trId);
        return headers;
    }
}
