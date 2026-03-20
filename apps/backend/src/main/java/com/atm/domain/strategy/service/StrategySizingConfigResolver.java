package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.global.exception.BusinessException;
import org.springframework.stereotype.Component;

@Component
public class StrategySizingConfigResolver {

    public SizingConfigs resolve(StrategyDraft draft) {
        if (draft == null || draft.getRules() == null) {
            return SizingConfigs.empty();
        }

        Double riskPerTradeRatio = null;
        Double maxWeight = null;
        Integer maxNewEntriesPerRebalance = null;
        Integer liquidityLookbackDays = null;
        Double liquidityMaxRatio = null;
        Integer sectorMaxHoldings = null;

        for (StrategyRule rule : draft.getRules()) {
            if (!rule.isEnabled() || !isSizingRule(rule)) {
                continue;
            }
            String templateCode = rule.getTemplateCode() != null ? rule.getTemplateCode().trim() : "";
            switch (templateCode) {
                case "execution-risk-per-trade" -> {
                    riskPerTradeRatio = parseRequiredDoubleByOrder(rule, 1);
                    validateRatioRange(rule, "risk-per-trade", riskPerTradeRatio);
                }
                case "execution-max-weight" -> {
                    maxWeight = parseRequiredDoubleByOrder(rule, 1);
                    validateRatioRange(rule, "max-weight", maxWeight);
                }
                case "execution-max-daily-buys" -> {
                    maxNewEntriesPerRebalance = parseRequiredIntegerByOrder(rule, 1);
                    validatePositive(rule, "max-new-entries-per-rebalance", maxNewEntriesPerRebalance.doubleValue());
                }
                case "execution-position-vs-liquidity" -> {
                    liquidityLookbackDays = parseRequiredIntegerByOrder(rule, 1);
                    liquidityMaxRatio = parseRequiredDoubleByOrder(rule, 2);
                    validatePositive(rule, "liquidity-lookback-days", liquidityLookbackDays.doubleValue());
                    validateRatioRange(rule, "liquidity-max-ratio", liquidityMaxRatio);
                }
                case "execution-sector-max-holdings" -> {
                    sectorMaxHoldings = parseRequiredIntegerByOrder(rule, 1);
                    validatePositive(rule, "sector-max-holdings", sectorMaxHoldings.doubleValue());
                }
                default -> {
                }
            }
        }

        return new SizingConfigs(
                riskPerTradeRatio,
                maxWeight,
                maxNewEntriesPerRebalance,
                liquidityLookbackDays,
                liquidityMaxRatio,
                sectorMaxHoldings
        );
    }

    private boolean isSizingRule(StrategyRule rule) {
        if (rule == null || rule.getSection() == null) {
            return false;
        }
        return "sizing".equalsIgnoreCase(rule.getSection().trim());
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
        if (value == null || value <= 0.0d || value > 1.0d) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "invalid " + field + " value for template " + rule.getTemplateCode()
            );
        }
    }

    public record SizingConfigs(
            Double riskPerTradeRatio,
            Double maxWeight,
            Integer maxNewEntriesPerRebalance,
            Integer liquidityLookbackDays,
            Double liquidityMaxRatio,
            Integer sectorMaxHoldings
    ) {
        public static SizingConfigs empty() {
            return new SizingConfigs(null, null, null, null, null, null);
        }
    }
}
