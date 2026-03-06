package com.atm.global.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "data-go-kr.api")
public class DataGoKrProperties {
    private String baseUrl = "https://apis.data.go.kr";
    private String serviceKey;
}
