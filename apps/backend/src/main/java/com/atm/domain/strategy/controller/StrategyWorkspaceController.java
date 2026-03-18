package com.atm.domain.strategy.controller;

import com.atm.domain.strategy.dto.StrategyWorkspacePayload;
import com.atm.domain.strategy.dto.StrategyBuyPriorityCatalogResponse;
import com.atm.domain.strategy.dto.StrategyFilterCatalogResponse;
import com.atm.domain.strategy.service.StrategyBuyPriorityTemplateService;
import com.atm.domain.strategy.service.StrategyFilterTemplateService;
import com.atm.domain.strategy.service.StrategyWorkspaceService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/strategies")
@RequiredArgsConstructor
public class StrategyWorkspaceController {

    private final StrategyWorkspaceService strategyWorkspaceService;
    private final StrategyFilterTemplateService strategyFilterTemplateService;
    private final StrategyBuyPriorityTemplateService strategyBuyPriorityTemplateService;

    @GetMapping("/filter-templates")
    public ApiResponse<StrategyFilterCatalogResponse> getFilterTemplates() {
        return ApiResponse.success(strategyFilterTemplateService.getCatalog());
    }

    @GetMapping("/buy-priority-templates")
    public ApiResponse<StrategyBuyPriorityCatalogResponse> getBuyPriorityTemplates() {
        return ApiResponse.success(strategyBuyPriorityTemplateService.getCatalog());
    }

    @GetMapping("/workspace")
    public ApiResponse<StrategyWorkspacePayload> getWorkspace(@AuthenticationPrincipal Long userId) {
        return ApiResponse.success(strategyWorkspaceService.getWorkspace(userId));
    }

    @PutMapping("/workspace")
    public ApiResponse<StrategyWorkspacePayload> saveWorkspace(
            @AuthenticationPrincipal Long userId,
            @RequestBody StrategyWorkspacePayload workspace) {
        return ApiResponse.success(strategyWorkspaceService.saveWorkspace(userId, workspace));
    }
}
