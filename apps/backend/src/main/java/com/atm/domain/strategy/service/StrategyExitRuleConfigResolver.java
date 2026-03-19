package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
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
                    double multiplier = 2.0;
                    int period = 14;
                    for (var param : rule.getParams()) {
                        if ("atr_multiplier".equalsIgnoreCase(param.getKey())) {
                            multiplier = parseDouble(param.getValue(), multiplier);
                        } else if ("atr_period".equalsIgnoreCase(param.getKey())) {
                            period = Math.max(1, (int) Math.round(parseDouble(param.getValue(), period)));
                        }
                    }
                    atrStop = new StrategyExitRuleEvaluator.ExitAtrStopConfig(multiplier, period);
                }
                case "exit-trend-break" -> {
                    int maPeriod = 20;
                    int consecutiveDays = 2;
                    for (var param : rule.getParams()) {
                        if ("ma_period".equalsIgnoreCase(param.getKey())) {
                            maPeriod = Math.max(1, (int) Math.round(parseDouble(param.getValue(), maPeriod)));
                        } else if ("consecutive_days".equalsIgnoreCase(param.getKey())) {
                            consecutiveDays = Math.max(1, (int) Math.round(parseDouble(param.getValue(), consecutiveDays)));
                        }
                    }
                    trendBreak = new StrategyExitRuleEvaluator.TrendBreakConfig(maPeriod, consecutiveDays);
                }
                case "exit-max-hold-days" -> {
                    for (var param : rule.getParams()) {
                        if ("max_hold_days".equalsIgnoreCase(param.getKey())) {
                            maxHoldDays = Math.max(1, (int) Math.round(parseDouble(param.getValue(), 20)));
                        }
                    }
                }
                case "exit-breakout-failure" -> {
                    for (var param : rule.getParams()) {
                        if ("breakout_failure_days".equalsIgnoreCase(param.getKey())) {
                            breakoutFailureDays = Math.max(1, (int) Math.round(parseDouble(param.getValue(), 5)));
                        }
                    }
                }
                case "exit-no-progress" -> {
                    for (var param : rule.getParams()) {
                        if ("no_progress_days".equalsIgnoreCase(param.getKey())) {
                            noProgressDays = Math.max(1, (int) Math.round(parseDouble(param.getValue(), 10)));
                        }
                    }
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

    private double parseDouble(String raw, double defaultValue) {
        try {
            return Double.parseDouble(raw);
        } catch (Exception ignored) {
            return defaultValue;
        }
    }
}
