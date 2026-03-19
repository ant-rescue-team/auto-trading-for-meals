package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.global.exception.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class StrategyExitRuleConfigResolver {

    public StrategyExitRuleEvaluator.ExitRuleConfigs resolve(StrategyDraft draft) {
        if (draft == null || draft.getRules() == null) {
            return null;
        }

        StrategyExitRuleEvaluator.ExitAtrStopConfig atrStop = null;
        StrategyExitRuleEvaluator.TrendBreakConfig trendBreak = null;
        Integer maxHoldDays = null;
        Integer breakoutFailureDays = null;
        Integer noProgressDays = null;

        for (StrategyRule rule : draft.getRules()) {
            if (!rule.isEnabled() || !"exit".equalsIgnoreCase(rule.getSection())) {
                continue;
            }
            String templateCode = rule.getTemplateCode() != null ? rule.getTemplateCode().trim() : "";
            switch (templateCode) {
                case "exit-atr-stop" -> {
                    double multiplier = parseRequiredDoubleByOrder(rule, 1);
                    int period = Math.max(1, (int) Math.round(parseRequiredDoubleByOrder(rule, 2)));
                    validatePositive(rule, "atr-multiplier", multiplier);
                    validatePositive(rule, "atr-period", (double) period);
                    atrStop = new StrategyExitRuleEvaluator.ExitAtrStopConfig(multiplier, period);
                }
                case "exit-trend-break" -> {
                    int maPeriod = Math.max(1, (int) Math.round(parseRequiredDoubleByOrder(rule, 1)));
                    int consecutiveDays = Math.max(1, (int) Math.round(parseRequiredDoubleByOrder(rule, 2)));
                    validatePositive(rule, "trend-break-ma-period", (double) maPeriod);
                    validatePositive(rule, "trend-break-consecutive-days", (double) consecutiveDays);
                    trendBreak = new StrategyExitRuleEvaluator.TrendBreakConfig(maPeriod, consecutiveDays);
                }
                case "exit-max-hold-days" -> {
                    maxHoldDays = Math.max(1, (int) Math.round(parseRequiredDoubleByOrder(rule, 1)));
                    validatePositive(rule, "max-hold-days", (double) maxHoldDays);
                }
                case "exit-breakout-failure" -> {
                    breakoutFailureDays = Math.max(1, (int) Math.round(parseRequiredDoubleByOrder(rule, 1)));
                    validatePositive(rule, "breakout-failure-days", (double) breakoutFailureDays);
                }
                case "exit-no-progress" -> {
                    noProgressDays = Math.max(1, (int) Math.round(parseRequiredDoubleByOrder(rule, 1)));
                    validatePositive(rule, "no-progress-days", (double) noProgressDays);
                }
                default -> {
                }
            }
        }

        return new StrategyExitRuleEvaluator.ExitRuleConfigs(
                atrStop,
                trendBreak,
                maxHoldDays,
                breakoutFailureDays,
                noProgressDays
        );
    }

    private double parseRequiredDoubleByOrder(StrategyRule rule, int order) {
        return rule.getParams().stream()
                .filter(param -> param.getParamOrder() == order)
                .findFirst()
                .map(param -> parseRequiredDouble(rule, order, param.getValue()))
                .orElseThrow(() -> new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "missing param(order=" + order + ") for template " + rule.getTemplateCode()
                ));
    }

    private double parseRequiredDouble(StrategyRule rule, int order, String raw) {
        try {
            return Double.parseDouble(raw);
        } catch (Exception ignored) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid numeric param(order=" + order + ") for template " + rule.getTemplateCode()
            );
        }
    }

    private void validatePositive(StrategyRule rule, String field, double value) {
        if (value <= 0.0d) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid " + field + " value for template " + rule.getTemplateCode()
            );
        }
    }
}
