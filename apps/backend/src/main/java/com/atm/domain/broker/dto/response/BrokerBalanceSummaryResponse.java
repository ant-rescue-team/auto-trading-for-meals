package com.atm.domain.broker.dto.response;

/**
 * KIS inquire-balance output2 기반 계좌 요약 응답
 *
 * @param deposit      예수금 총금액      (dnca_tot_amt)
 * @param stockValue   주식 평가금액      (scts_evlu_amt)
 * @param totalAsset   총 평가금액        (tot_evlu_amt = deposit + stockValue)
 * @param todayPnl     오늘 평가 손익액   (evlu_pfls_smtl_amt)
 * @param todayPnlRate 오늘 자산 증감률 % (asst_icdc_erng_rt)
 * @param tradingMode  모의("PAPER") / 실전("LIVE")
 */
public record BrokerBalanceSummaryResponse(
        String deposit,
        String stockValue,
        String totalAsset,
        String todayPnl,
        String todayPnlRate,
        String cumulativeReturn,
        String mdd,
        String winRate,
        String todayWinRate,
        String tradingMode
) {
}