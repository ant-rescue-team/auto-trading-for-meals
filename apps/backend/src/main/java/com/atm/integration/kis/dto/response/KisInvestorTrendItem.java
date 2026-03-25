package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class KisInvestorTrendItem {

    @JsonProperty("stck_bsop_date")
    private String stckBsopDate;

    @JsonProperty("prsn_ntby_qty")
    private String prsnNtbyQty;

    @JsonProperty("frgn_ntby_qty")
    private String frgnNtbyQty;

    @JsonProperty("orgn_ntby_qty")
    private String orgnNtbyQty;

    @JsonProperty("prsn_ntby_tr_pbmn")
    private String prsnNtbyTrPbmn;

    @JsonProperty("frgn_ntby_tr_pbmn")
    private String frgnNtbyTrPbmn;

    @JsonProperty("orgn_ntby_tr_pbmn")
    private String orgnNtbyTrPbmn;
}
