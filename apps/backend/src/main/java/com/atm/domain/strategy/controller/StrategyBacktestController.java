package com.atm.domain.strategy.controller;

import com.atm.domain.strategy.dto.StrategyBacktestRequest;
import com.atm.domain.strategy.dto.StrategyBacktestRequestResponse;
import com.atm.domain.strategy.service.StrategyBacktestRequestService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/strategies/backtests")
@RequiredArgsConstructor
public class StrategyBacktestController {

    private final StrategyBacktestRequestService strategyBacktestRequestService;

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<StrategyBacktestRequestResponse> requestBacktest(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody StrategyBacktestRequest request
    ) {
        return ApiResponse.success(strategyBacktestRequestService.createRequest(userId, request));
    }
}
