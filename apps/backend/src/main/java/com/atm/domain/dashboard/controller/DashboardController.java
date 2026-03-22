package com.atm.domain.dashboard.controller;

import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.dashboard.dto.response.DashboardAccountSummaryResponse;
import com.atm.domain.dashboard.service.DashboardService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 대시보드 컨트롤러
 *
 * <pre>
 * GET /api/dashboard/account-summary?tradingMode=PAPER
 *   → 총자산 / 오늘 손익 요약 (대시보드 우측 상단 카드)
 * </pre>
 */
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    /**
     * 총자산 / 오늘 손익 요약 조회
     *
     * <pre>
     * 요청 예시:
     *   GET /api/dashboard/account-summary?tradingMode=PAPER   (모의투자)
     *   GET /api/dashboard/account-summary?tradingMode=LIVE    (실전투자)
     *
     * 응답 예시 (KIS 연동됨):
     * {
     *   "success": true,
     *   "data": {
     *     "tradingMode": "PAPER",
     *     "isLinked": true,
     *     "totalAsset": 52430000,
     *     "stockEvalAmount": 37430000,
     *     "depositAmount": 15000000,
     *     "todayPnl": 430000,
     *     "todayPnlRate": 0.83
     *   }
     * }
     *
     * 응답 예시 (KIS 미연동):
     * {
     *   "success": true,
     *   "data": {
     *     "tradingMode": "PAPER",
     *     "isLinked": false
     *   }
     * }
     * </pre>
     *
     * @param userId      JWT 토큰에서 추출된 사용자 ID
     * @param tradingMode 조회할 계좌 유형 (PAPER=모의, LIVE=실전), 기본값 PAPER
     */
    @GetMapping("/account-summary")
    public ApiResponse<DashboardAccountSummaryResponse> getAccountSummary(
            @AuthenticationPrincipal Long userId,
            @RequestParam(defaultValue = "PAPER") TradingMode tradingMode) {

        return ApiResponse.success(dashboardService.getAccountSummary(userId, tradingMode));
    }
}
