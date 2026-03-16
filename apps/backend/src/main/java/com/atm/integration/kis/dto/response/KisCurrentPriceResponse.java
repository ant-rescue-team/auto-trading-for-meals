package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
public class KisCurrentPriceResponse {
    private String rt_cd;
    private String msg_cd;
    private String msg1;
    private Output output;

    @Data
    public static class Output {
        @JsonProperty("stck_bsop_date")
        private String stckBsopDate;

        @JsonProperty("stck_prpr")
        private String stckPrpr;

        @JsonProperty("prdy_vrss")
        private String prdyVrss;

        @JsonProperty("prdy_vrss_sign")
        private String prdyVrssSign;

        @JsonProperty("prdy_ctrt")
        private String prdyCtrt;

        @JsonProperty("acml_vol")
        private String acmlVol;

        @JsonProperty("acml_tr_pbmn")
        private String acmlTrPbmn;

        @JsonProperty("stck_oprc")
        private String stckOprc;

        @JsonProperty("stck_hgpr")
        private String stckHgpr;

        @JsonProperty("stck_lwpr")
        private String stckLwpr;

        @JsonProperty("stck_sdpr")
        private String stckSdpr;

        @JsonProperty("lstn_stcn")
        private String lstnStcn;

        @JsonProperty("hts_avls")
        private String htsAvls;

        @JsonProperty("per")
        private String per;

        @JsonProperty("pbr")
        private String pbr;

        @JsonProperty("eps")
        private String eps;

        @JsonProperty("bps")
        private String bps;

        @JsonProperty("hts_frgn_ehrt")
        private String htsFrgnEhrt;

        @JsonProperty("frgn_hldn_qty")
        private String frgnHldnQty;

        @JsonProperty("mang_issu_cls_code")
        private String mangIssuClsCode;

        @JsonProperty("temp_stop_yn")
        private String tempStopYn;
    }
}
