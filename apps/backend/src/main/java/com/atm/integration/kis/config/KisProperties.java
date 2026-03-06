package com.atm.integration.kis.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "kis.api")
public class KisProperties {
    private String baseUrl;
    private String key;
    private String secret;
    private String manualToken;
    private String wsUrl;
    private String wsTrId;
    private String wsCustType;
    private Long wsReconnectDelayMs;
}
