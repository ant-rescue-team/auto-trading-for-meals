package com.atm.domain.strategy.controller;

import com.atm.domain.strategy.dto.request.StrategyBacktestRequest;
import com.atm.domain.strategy.dto.response.StrategyBacktestEventsResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestOverviewResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestRequestResponse;
import com.atm.domain.strategy.dto.response.StrategyBacktestReturnsResponse;
import com.atm.domain.strategy.dto.response.StrategyLatestBacktestSummaryResponse;
import com.atm.domain.strategy.service.StrategyBacktestQueryService;
import com.atm.domain.strategy.service.StrategyBacktestRequestService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/strategies/backtests")
@RequiredArgsConstructor
@Slf4j
public class StrategyBacktestController {

    private final StrategyBacktestRequestService strategyBacktestRequestService;
    private final StrategyBacktestQueryService strategyBacktestQueryService;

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

    @GetMapping("/{backtestId}/overview")
    public ApiResponse<StrategyBacktestOverviewResponse> getBacktestOverview(
            @PathVariable String backtestId
    ) {
        return ApiResponse.success(strategyBacktestQueryService.getOverview(backtestId));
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
}
