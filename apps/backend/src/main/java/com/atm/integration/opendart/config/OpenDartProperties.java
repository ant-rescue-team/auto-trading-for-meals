package com.atm.integration.opendart.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.market-data.opendart")
public class OpenDartProperties {

    private boolean enabled = false;
    private String apiKey;
    private String baseUrl = "https://opendart.fss.or.kr";
    private int minIntervalMs = 120;
    private int maxApiCallsPerRun = 5000;
}
