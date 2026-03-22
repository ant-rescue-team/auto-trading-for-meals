package com.atm.domain.broker.dto.response;

/**
 * KIS inquire-daily-ccld (주식 일별 주문체결 조회) output1 응답 DTO
 *
 * KIS 원문 필드 매핑:
 *   ord_dt          → orderDate  (주문일자 YYYYMMDD)
 *   ord_tmd         → orderTime  (주문시각 HHMMSS)
 *   odno            → orderNo    (주문번호)
 *   pdno            → symbolCode
 *   prdt_name       → symbolName
 *   sll_buy_dvsn_cd → side  (01=매도, 02=매수)
 *   tot_ccld_qty    → quantity   (총체결수량)
 *   avg_prvs        → price      (체결평균가)
 *   pchs_avg_pric   → avgBuyPrice (매입단가, 매도 시 손익 계산용)
 */
public record BrokerTradeResponse(
        String orderDate,    // 주문일자 (YYYY-MM-DD 변환)
        String orderTime,    // 주문시각 (HH:MM:SS 변환)
        String orderNo,      // 주문번호
        String symbolCode,   // 종목코드
        String symbolName,   // 종목명
        String side,         // BUY | SELL
        long   quantity,     // 체결수량
        long   price,        // 체결평균가 (원)
        long   amount,       // 체결금액
        Double pnlRate       // 손익율 % (매도 시, 매수 시 null)
) {}
