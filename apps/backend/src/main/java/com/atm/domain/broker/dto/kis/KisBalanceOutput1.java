package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS inquire-balance output1 — 보유 종목 한 건 */
public record KisBalanceOutput1(
        @JsonProperty("pdno")          String symbolCode,
        @JsonProperty("prdt_name")     String symbolName,
        @JsonProperty("hldg_qty")      String holdingQty,
        @JsonProperty("pchs_avg_pric") String avgBuyPrice,
        @JsonProperty("prpr")          String currentPrice,
        @JsonProperty("evlu_pfls_rt")  String pnlRate,
        @JsonProperty("evlu_amt")      String evaluationAmount
) {}