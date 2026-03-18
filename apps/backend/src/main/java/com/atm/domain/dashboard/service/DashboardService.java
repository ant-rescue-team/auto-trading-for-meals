package com.atm.domain.dashboard.service;

import com.atm.domain.broker.exception.BrokerErrorCode;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.dashboard.dto.response.DashboardAccountSummaryResponse;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Set;

/**
 * 대시보드 서비스
 * <p>
 * 대시보드 우측 상단 "총자산 / 오늘 손익" 카드에 필요한 데이터를 조합한다.
 * KIS API (inquire-balance) 를 통해 실시간 계좌 잔고를 조회한다.
 * </p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final Set<String> VALID_TRADING_MODES = Set.of("PAPER", "LIVE");

    private final BrokerService brokerService;

    /**
     * 총자산 / 오늘 손익 요약 조회
     * <p>
     * KIS API output2 주요 필드 매핑:
     * <pre>
     * tot_evlu_amt      → totalAsset      : 총 평가금액 (예수금 + 주식 평가금액)
     * scts_evlu_amt     → stockEvalAmount : 주식 평가금액
     * dnca_tot_amt      → depositAmount   : 예수금 총금액
     * evlu_pfls_smtl_amt→ todayPnl        : 평가손익 합계 (미실현손익, 당일 오늘 손익으로 표시)
     * asst_icdc_erng_rt → todayPnlRate    : 자산 증감 수익률 (%)
     * </pre>
     * </p>
     *
     * @param userId      인증된 사용자 ID
     * @param tradingMode "PAPER" or "LIVE"
     * @return 대시보드 계좌 요약 응답
     */
    public DashboardAccountSummaryResponse getAccountSummary(Long userId, String tradingMode) {
        String mode = tradingMode.toUpperCase();

        if (!VALID_TRADING_MODES.contains(mode)) {
            log.warn("[Dashboard] 잘못된 tradingMode 요청 - userId={}, mode={}", userId, mode);
            throw new BusinessException(BrokerErrorCode.INVALID_TRADING_MODE);
        }

        // KIS 미연동 상태이면 isLinked=false 응답 반환 (예외 아님)
        try {
            Map<String, Object> output2 = brokerService.getKisBalanceSummary(userId, mode);

            if (output2.isEmpty()) {
                log.info("[Dashboard] KIS 잔고 output2 비어있음 - userId={}, mode={}", userId, mode);
                return DashboardAccountSummaryResponse.notLinked(mode);
            }

            BigDecimal totalAsset       = parseBigDecimal(output2, "tot_evlu_amt");
            BigDecimal stockEvalAmount  = parseBigDecimal(output2, "scts_evlu_amt");
            BigDecimal depositAmount    = parseBigDecimal(output2, "dnca_tot_amt");
            BigDecimal todayPnl         = parseBigDecimal(output2, "evlu_pfls_smtl_amt");
            BigDecimal todayPnlRateRaw  = parseBigDecimal(output2, "asst_icdc_erng_rt");

            // 수익률: KIS가 소수 형태(예: 2.35)로 줄 경우 그대로 사용
            BigDecimal todayPnlRate = todayPnlRateRaw != null
                    ? todayPnlRateRaw.setScale(2, RoundingMode.HALF_UP)
                    : null;

            log.info("[Dashboard] 계좌 요약 조회 성공 - userId={}, mode={}, totalAsset={}",
                    userId, mode, totalAsset);

            return DashboardAccountSummaryResponse.builder()
                    .tradingMode(mode)
                    .isLinked(true)
                    .totalAsset(totalAsset)
                    .stockEvalAmount(stockEvalAmount)
                    .depositAmount(depositAmount)
                    .todayPnl(todayPnl)
                    .todayPnlRate(todayPnlRate)
                    .build();

        } catch (BusinessException e) {
            // BROKER_KEY_NOT_FOUND → 미연동 상태로 처리
            if (e.getErrorCode() == BrokerErrorCode.BROKER_KEY_NOT_FOUND) {
                log.info("[Dashboard] KIS 키 미등록 - userId={}, mode={}", userId, mode);
                return DashboardAccountSummaryResponse.notLinked(mode);
            }
            throw e;
        } catch (Exception e) {
            log.error("[Dashboard] KIS API 호출 실패 - userId={}, mode={}, error={}",
                    userId, mode, e.getMessage(), e);
            // KIS 장애 시에도 대시보드 전체가 깨지면 안 되므로 isLinked=false 응답
            return DashboardAccountSummaryResponse.notLinked(mode);
        }
    }

    // ─────────────────────────────────────────────────────
    // 내부 유틸: KIS 응답 Map에서 BigDecimal 파싱
    // KIS는 숫자를 String으로 반환함 (예: "15000000")
    // ─────────────────────────────────────────────────────
    private BigDecimal parseBigDecimal(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null) return null;
        String str = val.toString().trim();
        if (str.isEmpty() || str.equals("-")) return null;
        try {
            return new BigDecimal(str);
        } catch (NumberFormatException e) {
            log.warn("[Dashboard] BigDecimal 파싱 실패 - key={}, value={}", key, str);
            return null;
        }
    }
}
