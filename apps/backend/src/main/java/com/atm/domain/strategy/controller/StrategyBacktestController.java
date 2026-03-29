package com.atm.domain.strategy.controller;

import com.atm.domain.strategy.dto.request.StrategyBacktestRequest;
import com.atm.domain.strategy.dto.request.StrategyFilterDiagnosticsRequest;
import com.atm.domain.strategy.dto.response.StrategyBacktestEventsResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestHistoryResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestOverviewResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestRequestResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestReturnsResponse;
import com.atm.domain.strategy.dto.response.StrategyFilterDiagnosticsResponse;
import com.atm.domain.strategy.dto.response.StrategyLatestBacktestSummaryResponse;
import com.atm.domain.auth.jwt.JwtTokenProvider;
import com.atm.domain.strategy.service.StrategyBacktestProgressSseService;
import com.atm.domain.strategy.service.StrategyBacktestQueryService;
import com.atm.domain.strategy.service.StrategyBacktestRequestService;
import com.atm.domain.strategy.service.StrategyFilterDiagnosticsService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/strategies/backtests")
@RequiredArgsConstructor
@Slf4j
public class StrategyBacktestController {

    private final StrategyBacktestRequestService strategyBacktestRequestService;
    private final StrategyBacktestQueryService strategyBacktestQueryService;
    private final StrategyBacktestProgressSseService strategyBacktestProgressSseService;
    private final StrategyFilterDiagnosticsService strategyFilterDiagnosticsService;
    private final JwtTokenProvider jwtTokenProvider;

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<StrategyBacktestRequestResponse> requestBacktest(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody StrategyBacktestRequest request
    ) {
        log.debug("[StrategyBacktest] request received userId={} strategyId={} startDate={} capital={} cycle={} maxHoldings={} rangeMode={}",
                userId,
                request.getStrategyId(),
                request.getStartDate(),
                request.getCapital(),
                request.getRebalanceCycle(),
                request.getMaxHoldings(),
                request.getBacktestRangeMode());
        return ApiResponse.success(strategyBacktestRequestService.createRequest(userId, request));
    }

    @PostMapping("/{backtestId}/interrupt")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<Void> interruptBacktest(
            @AuthenticationPrincipal Long userId,
            @PathVariable String backtestId
    ) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }
        strategyBacktestRequestService.interruptRequest(userId, backtestId);
        return ApiResponse.success();
    }

    @PostMapping("/{backtestId}/cancel")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<Void> cancelBacktest(
            @AuthenticationPrincipal Long userId,
            @PathVariable String backtestId
    ) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }
        strategyBacktestRequestService.interruptRequest(userId, backtestId);
        return ApiResponse.success();
    }

    @DeleteMapping("/{backtestId}")
    public ApiResponse<Void> deleteBacktest(
            @AuthenticationPrincipal Long userId,
            @PathVariable String backtestId
    ) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }
        strategyBacktestRequestService.deleteBacktest(userId, backtestId);
        return ApiResponse.success();
    }

    @GetMapping("/{backtestId}/overview")
    public ApiResponse<StrategyBacktestOverviewResponse> getBacktestOverview(
            @PathVariable String backtestId
    ) {
        return ApiResponse.success(strategyBacktestQueryService.getOverview(backtestId));
    }

    @GetMapping(value = "/{backtestId}/progress/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamBacktestProgress(
            @PathVariable String backtestId
    ) {
        StrategyBacktestProgressSseService.Registration registration = strategyBacktestProgressSseService.register(backtestId);
        SseEmitter emitter = registration.emitter();

        Runnable cleanup = () -> strategyBacktestProgressSseService.unregister(registration.backtestId(), registration.emitterId());
        emitter.onCompletion(cleanup);
        emitter.onTimeout(() -> {
            cleanup.run();
            emitter.complete();
        });
        emitter.onError(ignored -> cleanup.run());
        return emitter;
    }

    @GetMapping(value = "/progress/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamMyBacktestProgress(
            @AuthenticationPrincipal Long userId,
            @RequestParam(required = false) String accessToken
    ) {
        Long resolvedUserId = userId;
        if (resolvedUserId == null && accessToken != null && !accessToken.isBlank()) {
            try {
                String normalizedToken = accessToken.trim();
                if (jwtTokenProvider.validateToken(normalizedToken) && jwtTokenProvider.isAccessToken(normalizedToken)) {
                    resolvedUserId = jwtTokenProvider.getUserIdFromToken(normalizedToken);
                }
            } catch (Exception ignored) {
                // no-op
            }
        }

        if (resolvedUserId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }

        StrategyBacktestProgressSseService.UserRegistration registration =
                strategyBacktestProgressSseService.registerUser(resolvedUserId);
        SseEmitter emitter = registration.emitter();

        Runnable cleanup = () -> strategyBacktestProgressSseService.unregisterUser(
                registration.userId(),
                registration.emitterId()
        );
        emitter.onCompletion(cleanup);
        emitter.onTimeout(() -> {
            cleanup.run();
            emitter.complete();
        });
        emitter.onError(ignored -> cleanup.run());
        return emitter;
    }

    @GetMapping("/{backtestId}/returns")
    public ApiResponse<StrategyBacktestReturnsResponse> getBacktestReturns(
            @PathVariable String backtestId,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to
    ) {
        return ApiResponse.success(strategyBacktestQueryService.getReturns(backtestId, from, to));
    }

    @GetMapping("/{backtestId}/events")
    public ApiResponse<StrategyBacktestEventsResponse> getBacktestEvents(
            @PathVariable String backtestId
    ) {
        return ApiResponse.success(strategyBacktestQueryService.getEvents(backtestId));
    }

    @GetMapping("/latest-summaries")
    public ApiResponse<List<StrategyLatestBacktestSummaryResponse>> getLatestSummaries(
            @AuthenticationPrincipal Long userId,
            @RequestParam List<Long> strategyIds
    ) {
        return ApiResponse.success(strategyBacktestQueryService.getLatestSummaries(userId, strategyIds));
    }

    @GetMapping("/history")
    public ApiResponse<List<StrategyBacktestHistoryResponse>> getHistory(
            @AuthenticationPrincipal Long userId,
            @RequestParam Long strategyId,
            @RequestParam(defaultValue = "20") int limit
    ) {
        return ApiResponse.success(strategyBacktestQueryService.getHistory(userId, strategyId, limit));
    }

    @PostMapping("/diagnostics/filters")
    public ApiResponse<StrategyFilterDiagnosticsResponse> diagnoseFilters(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody StrategyFilterDiagnosticsRequest request
    ) {
        return ApiResponse.success(strategyFilterDiagnosticsService.diagnose(userId, request));
    }
}
