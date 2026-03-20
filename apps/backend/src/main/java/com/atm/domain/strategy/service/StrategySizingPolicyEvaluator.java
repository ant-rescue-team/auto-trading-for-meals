package com.atm.domain.strategy.service;

import com.atm.domain.symbol.entity.Symbol;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class StrategySizingPolicyEvaluator {

    public List<StrategySelectionService.CandidateSelection> selectBySectorLimit(
            List<StrategySelectionService.CandidateSelection> ranked,
            int maxHoldings,
            Integer sectorMaxHoldings
    ) {
        if (ranked == null || ranked.isEmpty() || maxHoldings <= 0) {
            return List.of();
        }
        int sectorLimit = sectorMaxHoldings != null && sectorMaxHoldings > 0 ? sectorMaxHoldings : Integer.MAX_VALUE;
        List<StrategySelectionService.CandidateSelection> selected = new ArrayList<>();
        Map<String, Integer> sectorCounts = new LinkedHashMap<>();

        for (StrategySelectionService.CandidateSelection candidate : ranked) {
            Symbol symbol = candidate.symbol();
            String key = sectorKey(symbol);
            int count = sectorCounts.getOrDefault(key, 0);
            if (count >= sectorLimit) {
                continue;
            }
            selected.add(candidate);
            sectorCounts.put(key, count + 1);
            if (selected.size() >= maxHoldings) {
                break;
            }
        }
        return selected;
    }

    public double capByMaxWeight(double targetValue, double asset, Double maxWeight) {
        if (maxWeight == null || maxWeight <= 0 || asset <= 0) {
            return targetValue;
        }
        return Math.min(targetValue, asset * maxWeight);
    }

    public double capByLiquidity(double targetValue, Double averageTradeValue, Double liquidityMaxRatio) {
        if (averageTradeValue == null || averageTradeValue <= 0 || liquidityMaxRatio == null || liquidityMaxRatio <= 0) {
            return targetValue;
        }
        return Math.min(targetValue, averageTradeValue * liquidityMaxRatio);
    }

    public Double resolveRiskCapValue(
            double asset,
            double close,
            double atr,
            Double atrMultiplier,
            Double riskPerTradeRatio
    ) {
        if (riskPerTradeRatio == null || riskPerTradeRatio <= 0) {
            return null;
        }
        if (close <= 0 || atr <= 0 || atrMultiplier == null || atrMultiplier <= 0 || asset <= 0) {
            return null;
        }

        double riskPerShare = atrMultiplier * atr;
        if (riskPerShare <= 0) {
            return null;
        }

        double riskBudget = asset * riskPerTradeRatio;
        long maxQuantityByRisk = (long) Math.floor(riskBudget / riskPerShare);
        if (maxQuantityByRisk <= 0) {
            return 0.0;
        }
        return maxQuantityByRisk * close;
    }

    public boolean canOpenNewPosition(
            long currentShares,
            int newEntriesThisRebalance,
            Integer maxNewEntriesPerRebalance
    ) {
        if (currentShares > 0) {
            return true;
        }
        if (maxNewEntriesPerRebalance == null || maxNewEntriesPerRebalance <= 0) {
            return true;
        }
        return newEntriesThisRebalance < maxNewEntriesPerRebalance;
    }

    private String sectorKey(Symbol symbol) {
        if (symbol == null) {
            return "";
        }
        String major = symbol.getSectorMajor() == null ? "" : symbol.getSectorMajor().trim();
        String sector = symbol.getSector() == null ? "" : symbol.getSector().trim();
        return major + "::" + sector;
    }
}
