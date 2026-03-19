package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.global.exception.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class StrategyEntryFilterConfigResolver {

    public StrategyEntryFilterEvaluator.EntryRuleConfigs resolve(StrategyDraft draft) {
        if (draft == null || draft.getRules() == null) {
            return StrategyEntryFilterEvaluator.EntryRuleConfigs.empty();
        }

        Integer medianTradeValueDays = null;
        Double medianTradeValueMin = null;
        Integer recentMinTradeValueDays = null;
        Double recentMinTradeValueMin = null;
        Integer listedDaysMin = null;
        Double minPrice = null;

        for (StrategyRule rule : draft.getRules()) {
            if (!rule.isEnabled() || !isUniverseRule(rule)) {
                continue;
            }
            String templateCode = rule.getTemplateCode() != null ? rule.getTemplateCode().trim() : "";
            switch (templateCode) {
                case "entry-median-trade-value-min" -> {
                    medianTradeValueDays = parseRequiredIntegerByOrder(rule, 1);
                    medianTradeValueMin = parseRequiredDoubleByOrder(rule, 2);
                    validatePositive(rule, "median-trade-days", medianTradeValueDays.doubleValue());
                    validatePositive(rule, "median-trade-min", medianTradeValueMin);
                }
                case "entry-recent-min-trade-value" -> {
                    recentMinTradeValueDays = parseRequiredIntegerByOrder(rule, 1);
                    recentMinTradeValueMin = parseRequiredDoubleByOrder(rule, 2);
                    validatePositive(rule, "recent-min-trade-days", recentMinTradeValueDays.doubleValue());
                    validatePositive(rule, "recent-min-trade-min", recentMinTradeValueMin);
                }
                case "entry-listed-days-min" -> {
                    listedDaysMin = parseRequiredIntegerByOrder(rule, 1);
                    validatePositive(rule, "listed-days", listedDaysMin.doubleValue());
                }
                case "entry-min-price" -> {
                    minPrice = parseRequiredDoubleByOrder(rule, 1);
                    validatePositive(rule, "min-price", minPrice);
                }
                default -> {
                }
            }
        }

        return new StrategyEntryFilterEvaluator.EntryRuleConfigs(
                medianTradeValueDays,
                medianTradeValueMin,
                recentMinTradeValueDays,
                recentMinTradeValueMin,
                listedDaysMin,
                minPrice
        );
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

    private boolean isUniverseRule(StrategyRule rule) {
        if (rule == null || rule.getSection() == null) {
            return false;
        }
        return "universe".equalsIgnoreCase(rule.getSection().trim());
    }

    private void validatePositive(StrategyRule rule, String field, Double value) {
        if (value == null || value <= 0.0d) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid " + field + " value for template " + rule.getTemplateCode()
            );
        }
    }
}
