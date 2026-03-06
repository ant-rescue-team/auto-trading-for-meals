package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class KisMinutePriceItem {

    @JsonProperty("stck_bsop_date")
    private String stckBsopDate;

    @JsonProperty("stck_cntg_hour")
    private String stckCntgHour;

    @JsonProperty("stck_oprc")
    private String stckOprc;

    @JsonProperty("stck_hgpr")
    private String stckHgpr;

    @JsonProperty("stck_lwpr")
    private String stckLwpr;

    @JsonProperty("stck_prpr")
    private String stckPrpr;

    @JsonProperty("cntg_vol")
    private String cntgVol;

    @JsonProperty("acml_tr_pbmn")
    private String acmlTrPbmn;

    @JsonProperty("acml_vol")
    private String acmlVol;
}