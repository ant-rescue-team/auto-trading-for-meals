package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class KisIndexDailyPriceItem {

    @JsonProperty("stck_bsop_date")
    private String stckBsopDate;

    @JsonProperty("bstp_nmix_oprc")
    private String bstpNmixOprc;

    @JsonProperty("bstp_nmix_hgpr")
    private String bstpNmixHgpr;

    @JsonProperty("bstp_nmix_lwpr")
    private String bstpNmixLwpr;

    @JsonProperty("bstp_nmix_prpr")
    private String bstpNmixPrpr;

    @JsonProperty("acml_vol")
    private String acmlVol;

    @JsonProperty("acml_tr_pbmn")
    private String acmlTrPbmn;
}
