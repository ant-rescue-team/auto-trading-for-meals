package com.atm.domain.dashboard.dto.response;

import lombok.Builder;

import java.math.BigDecimal;

/**
 * KIS 주식잔고조회 output1 기반 보유종목 상세
 *
 * <pre>
 * KIS output1 필드 매핑:
 *   pdno          → stockCode      : 종목코드
 *   prdt_name     → stockName      : 종목명
 *   hldg_qty      → holdingQty     : 보유수량
 *   pchs_avg_pric → avgBuyPrice    : 매입 평균가
 *   prpr          → currentPrice   : 현재가 (=stck_prpr)
 *   evlu_amt      → evalAmount     : 평가금액
 *   evlu_pfls_amt → evalPnl        : 평가손익금액
 *   evlu_pfls_rt  → evalPnlRate    : 평가손익률 (%)
 *   pchs_amt      → buyAmount      : 매입금액 합계
 * </pre>
 */
@Builder
public record HoldingStockDto(
        String stockCode,
        String stockName,
        Long holdingQty,
        BigDecimal avgBuyPrice,
        BigDecimal currentPrice,
        BigDecimal evalAmount,
        BigDecimal evalPnl,
        BigDecimal evalPnlRate,
        BigDecimal buyAmount
) {
}
