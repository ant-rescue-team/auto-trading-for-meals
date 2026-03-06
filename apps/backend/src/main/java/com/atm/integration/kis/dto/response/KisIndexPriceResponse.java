package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
public class KisIndexPriceResponse {
    private String rt_cd;
    private String msg_cd;
    private String msg1;
    private Output1 output1;

    @Data
    public static class Output1 {
        @JsonProperty("bstp_nmix_prpr")
        private String bstpNmixPrpr;

        @JsonProperty("bstp_nmix_prdy_vrss")
        private String bstpNmixPrdyVrss;

        @JsonProperty("prdy_vrss_sign")
        private String prdyVrssSign;

        @JsonProperty("bstp_nmix_prdy_ctrt")
        private String bstpNmixPrdyCtrt;

        @JsonProperty("acml_vol")
        private String acmlVol;

        @JsonProperty("acml_tr_pbmn")
        private String acmlTrPbmn;
    }
}
