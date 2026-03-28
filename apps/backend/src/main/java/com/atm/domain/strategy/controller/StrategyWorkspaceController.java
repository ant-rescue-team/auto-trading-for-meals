package com.atm.domain.strategy.controller;

import com.atm.domain.strategy.dto.payload.StrategyWorkspacePayload;
import com.atm.domain.strategy.dto.response.StrategyBuyPriorityCatalogResponse;
import com.atm.domain.strategy.dto.response.StrategyFilterCatalogResponse;
import com.atm.domain.strategy.service.StrategyBuyPriorityTemplateService;
import com.atm.domain.strategy.service.StrategyFilterTemplateService;
import com.atm.domain.strategy.service.StrategyWorkspaceService;
import com.atm.global.dto.ApiResponse;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/strategies")
@RequiredArgsConstructor
@Slf4j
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
        int strategyCount = workspace != null && workspace.getStrategies() != null
                ? workspace.getStrategies().size()
                : 0;
        log.info("[StrategyWorkspace] save received userId={} schemaVersion={} strategyCount={}",
                userId,
                workspace != null ? workspace.getSchemaVersion() : null,
                strategyCount);
        return ApiResponse.success(strategyWorkspaceService.saveWorkspace(userId, workspace));
    }

    @DeleteMapping("/{strategyId}")
    public ApiResponse<Void> deleteStrategy(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long strategyId) {
        strategyWorkspaceService.deleteStrategy(userId, strategyId);
        return ApiResponse.success();
    }
}
