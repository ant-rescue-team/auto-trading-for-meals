package com.atm.domain.broker.controller;

import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.domain.broker.dto.request.BrokerKeyRegisterRequest;
import com.atm.domain.broker.dto.response.BrokerHoldingResponse;
import com.atm.domain.broker.dto.response.BrokerKeyStatusResponse;
import com.atm.domain.broker.dto.response.BrokerTradeResponse;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.service.BrokerService;
import com.atm.global.dto.ApiResponse;
import com.atm.global.exception.BusinessException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/broker")
@RequiredArgsConstructor
public class BrokerController {

    private final BrokerService brokerService;

    /**
     * API 키 검증 + 등록
     * POST /api/broker/keys
     */
    @PostMapping("/keys")
    public ApiResponse<Void> registerKey(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody BrokerKeyRegisterRequest request) {
        Long authUserId = requireUserId(userId);
        brokerService.registerKey(authUserId, request);
        return ApiResponse.success(null);
    }

    /**
     * API 키 연동 해제
     * DELETE /api/broker/keys?tradingMode=LIVE
     */
    @DeleteMapping("/keys")
    public ApiResponse<Void> deleteKey(
            @AuthenticationPrincipal Long userId,
            @RequestParam TradingMode tradingMode) {
        Long authUserId = requireUserId(userId);
        brokerService.deleteKey(authUserId, tradingMode);
        return ApiResponse.success(null);
    }

    /**
     * 연동 상태 조회
     * GET /api/broker/keys/status?tradingMode=LIVE
     */
    @GetMapping("/keys/status")
    public ApiResponse<BrokerKeyStatusResponse> getKeyStatus(
            @AuthenticationPrincipal Long userId,
            @RequestParam TradingMode tradingMode) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(brokerService.getStatus(authUserId, tradingMode));
    }

    /**
     * 계좌 예수금 조회
     * GET /api/broker/account/balance?tradingMode=LIVE
     */
    @GetMapping("/account/balance")
    public ApiResponse<com.atm.domain.broker.dto.response.BrokerAccountBalanceResponse> getAccountBalance(
            @AuthenticationPrincipal Long userId,
            @RequestParam TradingMode tradingMode) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(brokerService.getAccountBalance(authUserId, tradingMode));
    }

    /**
     * 대시보드용 계좌 요약 조회 (예수금 / 나의 투자 / 총 자산 / 오늘 손익)
     * GET /api/broker/account/summary?tradingMode=PAPER
     */
    @GetMapping("/account/summary")
    public ApiResponse<com.atm.domain.broker.dto.response.BrokerBalanceSummaryResponse> getBalanceSummary(
            @AuthenticationPrincipal Long userId,
            @RequestParam TradingMode tradingMode) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(brokerService.getBalanceSummary(authUserId, tradingMode));
    }

    /**
     * 보유 종목 조회 (KIS inquire-balance output1)
     * GET /api/broker/holdings?tradingMode=PAPER
     */
    @GetMapping("/holdings")
    public ApiResponse<List<BrokerHoldingResponse>> getHoldings(
            @AuthenticationPrincipal Long userId,
            @RequestParam TradingMode tradingMode) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(brokerService.getHoldings(authUserId, tradingMode));
    }

    /**
     * 최근 거래내역 조회 (KIS inquire-daily-ccld)
     * GET /api/broker/trades?tradingMode=PAPER&fromDate=2026-03-01
     */
    @GetMapping("/trades")
    public ApiResponse<List<BrokerTradeResponse>> getTrades(
            @AuthenticationPrincipal Long userId,
            @RequestParam TradingMode tradingMode,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate) {
        Long authUserId = requireUserId(userId);
        return ApiResponse.success(brokerService.getTrades(authUserId, tradingMode, fromDate));
    }

    @GetMapping("/debug/balance")
    public org.springframework.http.ResponseEntity<?> debugBalance() {
        try {
            Long userId = 1L; // You might need to change this to the real User ID if needed, 1L usually works for the first local user
            return org.springframework.http.ResponseEntity.ok(brokerService.getAccountBalance(userId, TradingMode.PAPER));
        } catch (Exception e) {
            String errorDetails = "Class: " + e.getClass().getName() + " | Message: " + e.getMessage();
            try {
                java.io.File file = new java.io.File("c:/Users/SSAFY/Desktop/study/special-pjt/S14P21A607/apps/backend/error.txt");
                java.io.PrintWriter pw = new java.io.PrintWriter(new java.io.FileWriter(file));
                e.printStackTrace(pw);
                if (e instanceof org.springframework.web.client.RestClientResponseException) {
                    pw.println("BODY:");
                    pw.println(((org.springframework.web.client.RestClientResponseException) e).getResponseBodyAsString());
                    errorDetails += " | Body: " + ((org.springframework.web.client.RestClientResponseException) e).getResponseBodyAsString();
                }
                pw.close();
            } catch (Exception ignored) {}
            return org.springframework.http.ResponseEntity.status(500).body(errorDetails);
        }
    }

    private Long requireUserId(Long userId) {
        if (userId == null) {
            throw new BusinessException(AuthErrorCode.AUTHENTICATION_REQUIRED);
        }
        return userId;
    }
}
