package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyDraft;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class StrategySizingService {

    private final StrategySizingConfigResolver strategySizingConfigResolver;
    private final StrategySizingPolicyEvaluator strategySizingPolicyEvaluator;

    public StrategySizingService(
            StrategySizingConfigResolver strategySizingConfigResolver,
            StrategySizingPolicyEvaluator strategySizingPolicyEvaluator
    ) {
        this.strategySizingConfigResolver = strategySizingConfigResolver;
        this.strategySizingPolicyEvaluator = strategySizingPolicyEvaluator;
    }

    public StrategySizingConfigResolver.SizingConfigs resolveConfigs(StrategyDraft draft) {
        return strategySizingConfigResolver.resolve(draft);
    }

    public List<StrategySelectionService.CandidateSelection> selectBySectorLimit(
            List<StrategySelectionService.CandidateSelection> ranked,
            int maxHoldings,
            Integer sectorMaxHoldings
    ) {
        return strategySizingPolicyEvaluator.selectBySectorLimit(ranked, maxHoldings, sectorMaxHoldings);
    }

    public double capByMaxWeight(double targetValue, double asset, Double maxWeight) {
        return strategySizingPolicyEvaluator.capByMaxWeight(targetValue, asset, maxWeight);
    }

    public double capByLiquidity(double targetValue, Double avgTradeValue, Double maxRatio) {
        return strategySizingPolicyEvaluator.capByLiquidity(targetValue, avgTradeValue, maxRatio);
    }

    public boolean canOpenNewPosition(
            long currentShares,
            int newEntriesThisRebalance,
            Integer maxNewEntriesPerRebalance
    ) {
        return strategySizingPolicyEvaluator.canOpenNewPosition(
                currentShares,
                newEntriesThisRebalance,
                maxNewEntriesPerRebalance
        );
    }

    public Double resolveRiskCapValue(
            double asset,
            double close,
            double atr,
            Double atrMultiplier,
            Double riskPerTradeRatio
    ) {
        return strategySizingPolicyEvaluator.resolveRiskCapValue(
                asset,
                close,
                atr,
                atrMultiplier,
                riskPerTradeRatio
        );
    }
}
