package com.atm.domain.trading.controller;

import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.domain.trading.dto.request.TradingModeRequest;
import com.atm.domain.trading.dto.request.TradingStartRequest;
import com.atm.domain.trading.dto.request.TradingStopRequest;
import com.atm.domain.trading.dto.response.TradingActivityResponse;
import com.atm.domain.trading.dto.response.TradingAuditLogResponse;
import com.atm.domain.trading.dto.response.TradingSessionResponse;
import com.atm.domain.trading.entity.LiveTradingOrder;
import com.atm.domain.trading.service.TradingAuditLogService;
import com.atm.domain.trading.service.LiveTradingOrderQueueService;
import com.atm.domain.trading.service.LiveTradingService;
import com.atm.domain.trading.service.TradingActivityService;
import com.atm.global.dto.ApiResponse;
import com.atm.global.exception.BusinessException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 자동매매 세션 관리 API
 *
 * POST   /api/trading/start              자동매매 시작
 * POST   /api/trading/pause              일시정지
 * POST   /api/trading/resume             재개
 * POST   /api/trading/stop               중단
 * GET    /api/trading/sessions            활성 세션 목록 (대시보드 상태 복원)
 */
@RestController
@RequestMapping("/api/trading")
@RequiredArgsConstructor
public class LiveTradingController {

    private final LiveTradingService tradingService;
    private final TradingActivityService tradingActivityService;
    private final TradingAuditLogService tradingAuditLogService;
    private final LiveTradingOrderQueueService liveTradingOrderQueueService;

    @PostMapping("/start")
    public ApiResponse<TradingSessionResponse> start(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody TradingStartRequest request) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingService.start(authUserId, request));
    }

    @PostMapping("/pause")
    public ApiResponse<TradingSessionResponse> pause(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody TradingModeRequest request) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingService.pause(authUserId, request.tradingMode()));
    }

    @PostMapping("/resume")
    public ApiResponse<TradingSessionResponse> resume(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody TradingModeRequest request) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingService.resume(authUserId, request.tradingMode()));
    }

    @PostMapping("/stop")
    public ApiResponse<TradingSessionResponse> stop(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody TradingStopRequest request) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingService.stop(authUserId, request.stopType(), request.tradingMode()));
    }

    @GetMapping("/sessions")
    public ApiResponse<List<TradingSessionResponse>> getActiveSessions(
            @AuthenticationPrincipal Long userId) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingService.getActiveSessions(authUserId));
    }

    @GetMapping("/activity")
    public ApiResponse<TradingActivityResponse> getRecentActivity(
            @AuthenticationPrincipal Long userId,
            @RequestParam(required = false) String tradingMode,
            @RequestParam(defaultValue = "50") int limit) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingActivityService.getRecentActivity(authUserId, tradingMode, limit));
    }

    @GetMapping("/audit")
    public ApiResponse<List<TradingAuditLogResponse>> getRecentAuditLogs(
            @AuthenticationPrincipal Long userId,
            @RequestParam(required = false) String tradingMode,
            @RequestParam(defaultValue = "100") int limit) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(tradingAuditLogService.getRecentLogs(authUserId, tradingMode, limit));
    }

    @PostMapping("/orders/{orderId}/retry")
    public ApiResponse<Long> retryFailedOrderNow(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long orderId) {
        Long authUserId = requireUserId(userId);
        LiveTradingOrder order = liveTradingOrderQueueService.retryFailedOrderNow(authUserId, orderId);
        return ApiResponse.success(order.getId());
    }

    @PostMapping("/orders/{orderId}/execute-now")
    public ApiResponse<Long> executeScheduledOrderNow(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long orderId) {
        Long authUserId = requireUserId(userId);
        LiveTradingOrder order = liveTradingOrderQueueService.executeScheduledOpeningBuyNow(authUserId, orderId);
        return ApiResponse.success(order.getId());
    }

    @PostMapping("/orders/execute-now/batch")
    public ApiResponse<Integer> executeScheduledOrdersNowBatch(
            @AuthenticationPrincipal Long userId,
            @RequestParam String tradingMode) {
        Long authUserId = requireUserId(userId);
        int updatedCount = liveTradingOrderQueueService.executeAllScheduledOpeningBuysNow(authUserId, tradingMode);
        return ApiResponse.success(updatedCount);
    }

    private Long requireUserId(Long userId) {
        if (userId == null) {
            throw new BusinessException(AuthErrorCode.AUTHENTICATION_REQUIRED);
        }
        return userId;
    }
}
