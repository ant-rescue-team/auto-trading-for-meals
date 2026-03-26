package com.atm.domain.strategy.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
public class StrategyFilterDiagnosticsResponse {

    private Long strategyId;
    private String strategyName;
    private LocalDate asOfDate;
    private Integer scopedCandidates;
    private Integer universePassed;
    private Integer entryPassed;
    private Integer regimePassed;
    private Long candleLoadMs;
    private Long totalElapsedMs;
    private List<RuleStep> steps;

    @Getter
    @Builder
    public static class RuleStep {
        private String section;
        private String ruleCode;
        private String mode;
        private Integer beforeCount;
        private Integer afterCount;
        private Integer blockedCount;
        private Double blockedRate;
        private Long elapsedMs;
        private String detail;
    }
}
