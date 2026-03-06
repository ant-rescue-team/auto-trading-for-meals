package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class KisDailyPriceItem {

    @JsonProperty("stck_bsop_date")
    private String stckBsopDate;

    @JsonProperty("stck_oprc")
    private String stckOprc;

    @JsonProperty("stck_hgpr")
    private String stckHgpr;

    @JsonProperty("stck_lwpr")
    private String stckLwpr;

    @JsonProperty("stck_clpr")
    private String stckClpr;

    @JsonProperty("acml_vol")
    private String acmlVol;

    @JsonProperty("acml_tr_pbmn")
    private String acmlTrPbmn;
}
