package com.atm.integration.krx.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.market-data.universe-sync.krx-open-api")
public class KrxOpenApiProperties {

    private boolean enabled = false;
    private String authKey;
    private String kospi200Url;
    private String krx300Url;
    private List<String> codeFieldCandidates = List.of(
            "ISU_SRT_CD",
            "ISU_CD",
            "CMPST_ISU_SRT_CD",
            "SHRN_ISU_SRT_CD");
}
