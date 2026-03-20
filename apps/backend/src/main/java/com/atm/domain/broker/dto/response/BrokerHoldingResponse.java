package com.atm.domain.broker.dto.response;

/**
 * KIS inquire-balance output1 (종목별 잔고 상세) 응답 DTO
 *
 * KIS 원문 필드 매핑:
 *   pdno            → symbolCode
 *   prdt_name       → symbolName
 *   hldg_qty        → holdingQty
 *   pchs_avg_pric   → avgBuyPrice
 *   prpr            → currentPrice
 *   evlu_pfls_rt    → pnlRate
 *   evlu_amt        → evaluationAmount
 */
public record BrokerHoldingResponse(
        String symbolCode,        // 종목코드
        String symbolName,        // 종목명
        long   holdingQty,        // 보유수량
        double avgBuyPrice,       // 매입평균가격
        long   currentPrice,      // 현재가
        double pnlRate,           // 평가손익율 (%)
        long   evaluationAmount   // 평가금액 (원)
) {}