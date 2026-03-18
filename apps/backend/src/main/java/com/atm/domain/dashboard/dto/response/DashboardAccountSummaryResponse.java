package com.atm.domain.dashboard.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;

import java.math.BigDecimal;

/**
 * 대시보드 우측 상단 "총자산 / 오늘" 카드 응답 DTO
 *
 * <pre>
 * totalAsset      : 총 평가자산 (예수금 + 주식 평가금액)
 * stockEvalAmount : 주식 평가금액 (보유 종목 합산)
 * depositAmount   : 예수금 (주문 가능 현금)
 * todayPnl        : 오늘 손익 금액 (당일 실현 + 평가손익)
 * todayPnlRate    : 오늘 손익률 (%)
 * tradingMode     : PAPER(모의) / LIVE(실전)
 * isLinked        : KIS API 연동 여부 (false면 나머지 필드 null)
 * </pre>
 */
@Builder
@JsonInclude(JsonInclude.Include.ALWAYS)
public record DashboardAccountSummaryResponse(
        String tradingMode,
        boolean isLinked,
        BigDecimal totalAsset,
        BigDecimal stockEvalAmount,
        BigDecimal depositAmount,
        BigDecimal todayPnl,
        BigDecimal todayPnlRate
) {

    /**
     * KIS 미연동 상태일 때 반환할 기본 응답
     */
    public static DashboardAccountSummaryResponse notLinked(String tradingMode) {
        return DashboardAccountSummaryResponse.builder()
                .tradingMode(tradingMode)
                .isLinked(false)
                .totalAsset(null)
                .stockEvalAmount(null)
                .depositAmount(null)
                .todayPnl(null)
                .todayPnlRate(null)
                .build();
    }
}
