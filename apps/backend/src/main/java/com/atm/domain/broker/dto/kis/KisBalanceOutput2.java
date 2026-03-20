package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS inquire-balance output2 — 계좌 총괄 요약 */
public record KisBalanceOutput2(
        @JsonProperty("dnca_tot_amt")       String depositAmount,
        @JsonProperty("scts_evlu_amt")      String stockEvalAmount,
        @JsonProperty("tot_evlu_amt")       String totalEvalAmount,
        @JsonProperty("evlu_pfls_smtl_amt") String todayPnl,
        @JsonProperty("asst_icdc_erng_rt")  String todayPnlRate
) {}