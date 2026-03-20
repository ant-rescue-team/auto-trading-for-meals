package com.atm.domain.trading.controller;

import com.atm.domain.trading.dto.request.TradingStartRequest;
import com.atm.domain.trading.dto.request.TradingStopRequest;
import com.atm.domain.trading.dto.response.TradingSessionResponse;
import com.atm.domain.trading.service.LiveTradingService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 자동매매 세션 관리 API
 *
 * POST   /api/trading/start              자동매매 시작
 * POST   /api/trading/{strategyId}/pause  일시정지
 * POST   /api/trading/{strategyId}/resume 재개
 * POST   /api/trading/{strategyId}/stop   중단
 * GET    /api/trading/sessions            활성 세션 목록 (대시보드 상태 복원)
 */
@RestController
@RequestMapping("/api/trading")
@RequiredArgsConstructor
public class LiveTradingController {

    private final LiveTradingService tradingService;

    @PostMapping("/start")
    public ApiResponse<TradingSessionResponse> start(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody TradingStartRequest request) {
        return ApiResponse.success(tradingService.start(userId, request));
    }

    @PostMapping("/{strategyId}/pause")
    public ApiResponse<TradingSessionResponse> pause(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long strategyId) {
        return ApiResponse.success(tradingService.pause(userId, strategyId));
    }

    @PostMapping("/{strategyId}/resume")
    public ApiResponse<TradingSessionResponse> resume(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long strategyId) {
        return ApiResponse.success(tradingService.resume(userId, strategyId));
    }

    @PostMapping("/{strategyId}/stop")
    public ApiResponse<TradingSessionResponse> stop(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long strategyId,
            @Valid @RequestBody TradingStopRequest request) {
        return ApiResponse.success(tradingService.stop(userId, strategyId, request.stopType()));
    }

    @GetMapping("/sessions")
    public ApiResponse<List<TradingSessionResponse>> getActiveSessions(
            @AuthenticationPrincipal Long userId) {
        return ApiResponse.success(tradingService.getActiveSessions(userId));
    }
}