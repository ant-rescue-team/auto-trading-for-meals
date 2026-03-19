package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.global.exception.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class StrategyEntryConditionConfigResolver {

    public StrategyEntryConditionEvaluator.EntryConditionConfigs resolve(StrategyDraft draft) {
        if (draft == null || draft.getRules() == null) {
            return StrategyEntryConditionEvaluator.EntryConditionConfigs.empty();
        }

        Integer priceOverMaPeriod = null;
        Integer maBullishShortPeriod = null;
        Integer maBullishLongPeriod = null;
        Double momentumScoreMin = null;
        Integer newHighProximityWindow = null;
        Double newHighProximityMin = null;
        Integer breakoutConfirmationWindow = null;
        Integer relativeTradeValuePeriod = null;
        Double relativeTradeValueMin = null;

        for (StrategyRule rule : draft.getRules()) {
            if (!rule.isEnabled() || !isEntryRule(rule)) {
                continue;
            }
            String templateCode = rule.getTemplateCode() != null ? rule.getTemplateCode().trim() : "";
            switch (templateCode) {
                case "ranking-price-over-ma" -> {
                    priceOverMaPeriod = parseRequiredIntegerByOrder(rule, 1);
                    validatePositive(rule, "price-over-ma-period", priceOverMaPeriod.doubleValue());
                }
                case "ranking-ma-bullish" -> {
                    maBullishShortPeriod = parseRequiredIntegerByOrder(rule, 1);
                    maBullishLongPeriod = parseRequiredIntegerByOrder(rule, 2);
                    validatePositive(rule, "ma-bullish-short-period", maBullishShortPeriod.doubleValue());
                    validatePositive(rule, "ma-bullish-long-period", maBullishLongPeriod.doubleValue());
                }
                case "ranking-momentum-score-min" -> {
                    momentumScoreMin = parseRequiredDoubleByOrder(rule, 1);
                    validatePositive(rule, "momentum-score-min", momentumScoreMin);
                }
                case "ranking-new-high-proximity" -> {
                    newHighProximityWindow = parseRequiredIntegerByOrder(rule, 1);
                    newHighProximityMin = parseRequiredDoubleByOrder(rule, 2);
                    validatePositive(rule, "new-high-proximity-window", newHighProximityWindow.doubleValue());
                    validateRatioRange(rule, "new-high-proximity-min", newHighProximityMin);
                }
                case "ranking-breakout-confirmation" -> {
                    breakoutConfirmationWindow = parseRequiredIntegerByOrder(rule, 1);
                    validatePositive(rule, "breakout-confirmation-window", breakoutConfirmationWindow.doubleValue());
                }
                case "ranking-relative-trade-value" -> {
                    relativeTradeValuePeriod = parseRequiredIntegerByOrder(rule, 1);
                    relativeTradeValueMin = parseRequiredDoubleByOrder(rule, 2);
                    validatePositive(rule, "relative-trade-value-period", relativeTradeValuePeriod.doubleValue());
                    validatePositive(rule, "relative-trade-value-min", relativeTradeValueMin);
                }
                default -> {
                }
            }
        }

        return new StrategyEntryConditionEvaluator.EntryConditionConfigs(
                priceOverMaPeriod,
                maBullishShortPeriod,
                maBullishLongPeriod,
                momentumScoreMin,
                newHighProximityWindow,
                newHighProximityMin,
                breakoutConfirmationWindow,
                relativeTradeValuePeriod,
                relativeTradeValueMin
        );
    }

    private boolean isEntryRule(StrategyRule rule) {
        if (rule == null || rule.getSection() == null) {
            return false;
        }
        return "entry".equalsIgnoreCase(rule.getSection().trim());
    }

    private Integer parseRequiredIntegerByOrder(StrategyRule rule, int order) {
        return (int) Math.round(parseRequiredDoubleByOrder(rule, order));
    }

    private Double parseRequiredDoubleByOrder(StrategyRule rule, int order) {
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

    private void validatePositive(StrategyRule rule, String field, Double value) {
        if (value == null || value <= 0.0d) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid " + field + " value for template " + rule.getTemplateCode()
            );
        }
    }

    private void validateRatioRange(StrategyRule rule, String field, Double value) {
        if (value == null || value < 0.0d || value > 1.0d) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid " + field + " value for template " + rule.getTemplateCode()
            );
        }
    }
}
