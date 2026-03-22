package com.atm.domain.broker.dto.kis;

import com.fasterxml.jackson.annotation.JsonProperty;

/** KIS inquire-daily-ccld output1 — 체결 내역 한 건 */
public record KisCcldOutput1(
        @JsonProperty("ord_dt")          String orderDate,
        @JsonProperty("ord_tmd")         String orderTime,
        @JsonProperty("odno")            String orderNo,
        @JsonProperty("pdno")            String symbolCode,
        @JsonProperty("prdt_name")       String symbolName,
        @JsonProperty("sll_buy_dvsn_cd") String sideCode,       // 01=SELL, 02=BUY
        @JsonProperty("tot_ccld_qty")    String quantity,
        @JsonProperty("avg_prvs")        String price,
        @JsonProperty("tot_ccld_amt")    String amount,
        @JsonProperty("pchs_avg_pric")   String avgBuyPrice      // 손익률 계산용 (매도 시)
) {}
