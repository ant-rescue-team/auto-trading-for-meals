package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.global.exception.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class StrategyRiskFilterConfigResolver {

    public StrategyRiskFilterEvaluator.RegimeRuleConfigs resolve(StrategyDraft draft) {
        if (draft == null || draft.getRules() == null) {
            return StrategyRiskFilterEvaluator.RegimeRuleConfigs.empty();
        }

        Double marketBreadthMa60Min = null;
        Double marketBreadthMa20Min = null;
        Integer newHighNewLowRatioWindow = null;
        Double newHighNewLowRatioMin = null;
        Integer sectorBreadthPeriod = null;
        Double sectorBreadthMin = null;
        Integer sectorStrengthPeriod = null;
        Double sectorStrengthMin = null;

        for (StrategyRule rule : draft.getRules()) {
            if (!rule.isEnabled() || !isRegimeRule(rule)) {
                continue;
            }
            String templateCode = rule.getTemplateCode() != null ? rule.getTemplateCode().trim() : "";
            switch (templateCode) {
                case "risk-market-breadth-ma60" -> {
                    marketBreadthMa60Min = parseRequiredDoubleByOrder(rule, 1);
                    validateRatioRange(rule, "market-breadth-ma60", marketBreadthMa60Min);
                }
                case "risk-market-breadth-ma20" -> {
                    marketBreadthMa20Min = parseRequiredDoubleByOrder(rule, 1);
                    validateRatioRange(rule, "market-breadth-ma20", marketBreadthMa20Min);
                }
                case "risk-newhigh-newlow-ratio" -> {
                    newHighNewLowRatioWindow = parseRequiredIntegerByOrder(rule, 1);
                    newHighNewLowRatioMin = parseRequiredDoubleByOrder(rule, 2);
                    validatePositive(rule, "newhigh-newlow-ratio", newHighNewLowRatioMin);
                }
                case "risk-sector-breadth" -> {
                    sectorBreadthPeriod = parseRequiredIntegerByOrder(rule, 1);
                    sectorBreadthMin = parseRequiredDoubleByOrder(rule, 2);
                    validateRatioRange(rule, "sector-breadth", sectorBreadthMin);
                }
                case "risk-sector-strength" -> {
                    sectorStrengthPeriod = parseRequiredIntegerByOrder(rule, 1);
                    sectorStrengthMin = parseRequiredDoubleByOrder(rule, 2);
                }
                default -> {
                }
            }
        }

        return new StrategyRiskFilterEvaluator.RegimeRuleConfigs(
                marketBreadthMa60Min,
                marketBreadthMa20Min,
                newHighNewLowRatioWindow,
                newHighNewLowRatioMin,
                sectorBreadthPeriod,
                sectorBreadthMin,
                sectorStrengthPeriod,
                sectorStrengthMin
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

    private boolean isRegimeRule(StrategyRule rule) {
        if (rule == null || rule.getSection() == null) {
            return false;
        }
        return "regime".equalsIgnoreCase(rule.getSection().trim());
    }

    private void validateRatioRange(StrategyRule rule, String field, Double value) {
        if (value == null || value < 0.0d || value > 1.0d) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid " + field + " value for template " + rule.getTemplateCode()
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
}
