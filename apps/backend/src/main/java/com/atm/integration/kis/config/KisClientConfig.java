package com.atm.integration.kis.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

import org.springframework.scheduling.annotation.EnableAsync;

@Configuration
@EnableAsync
public class KisClientConfig {

    @Bean
    public RestClient restClient() {
        return RestClient.builder().build();
    }
}
