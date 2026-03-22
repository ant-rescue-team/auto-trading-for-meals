package com.atm.integration.kis.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class KisOrderResponse {

    @JsonProperty("rt_cd")
    private String rtCd;

    @JsonProperty("msg_cd")
    private String msgCd;

    @JsonProperty("msg1")
    private String msg1;

    @JsonProperty("output")
    private Output output;

    @Getter
    @Setter
    public static class Output {
        @JsonProperty("ODNO")
        private String orderNo;

        @JsonProperty("KRX_FWDG_ORD_ORGNO")
        private String branchNo;
    }
}
