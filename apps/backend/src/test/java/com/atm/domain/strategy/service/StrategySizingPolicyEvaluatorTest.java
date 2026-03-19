package com.atm.domain.strategy.service;

import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StrategySizingPolicyEvaluatorTest {

    private final StrategySizingPolicyEvaluator evaluator = new StrategySizingPolicyEvaluator();

    @Test
    void selectBySectorLimitAppliesSectorMaxAndMaxHoldingsTogether() {
        var ranked = List.of(
                candidate(symbol(1L, "AAA", "IT", "반도체"), 100),
                candidate(symbol(2L, "AAB", "IT", "반도체"), 90),
                candidate(symbol(3L, "BBB", "금융", "은행"), 80),
                candidate(symbol(4L, "CCC", "소비", "유통"), 70)
        );

        List<StrategySelectionService.CandidateSelection> selected = evaluator.selectBySectorLimit(ranked, 3, 1);

        assertEquals(List.of("AAA", "BBB", "CCC"),
                selected.stream().map(item -> item.symbol().getCode()).toList());
    }

    @Test
    void capByMaxWeightLimitsTargetValue() {
        double capped = evaluator.capByMaxWeight(10_000_000d, 50_000_000d, 0.08d);
        assertEquals(4_000_000d, capped, 1e-9);
    }

    @Test
    void capByLiquidityLimitsTargetValue() {
        double capped = evaluator.capByLiquidity(10_000_000d, 120_000_000d, 0.03d);
        assertEquals(3_600_000d, capped, 1e-9);
    }

    @Test
    void resolveRiskCapValueUsesAtrRiskBudget() {
        Double capped = evaluator.resolveRiskCapValue(
                50_000_000d,
                10_000d,
                500d,
                2.0d,
                0.004d
        );

        assertEquals(2_000_000d, capped, 1e-9);
    }

    @Test
    void canOpenNewPositionRespectsDailyBuyLimit() {
        assertFalse(evaluator.canOpenNewPosition(0L, 2, 2));
        assertTrue(evaluator.canOpenNewPosition(10L, 2, 2));
        assertTrue(evaluator.canOpenNewPosition(0L, 2, null));
    }

    private StrategySelectionService.CandidateSelection candidate(Symbol symbol, double score) {
        return new StrategySelectionService.CandidateSelection(symbol, score, null, 0.0d);
    }

    private Symbol symbol(Long id, String code, String sectorMajor, String sector) {
        Symbol symbol = BeanUtils.instantiateClass(Symbol.class);
        ReflectionTestUtils.setField(symbol, "id", id);
        ReflectionTestUtils.setField(symbol, "code", code);
        ReflectionTestUtils.setField(symbol, "name", code);
        ReflectionTestUtils.setField(symbol, "market", Market.KOSPI);
        ReflectionTestUtils.setField(symbol, "type", "COMMON");
        ReflectionTestUtils.setField(symbol, "sectorMajor", sectorMajor);
        ReflectionTestUtils.setField(symbol, "sector", sector);
        ReflectionTestUtils.setField(symbol, "isActive", true);
        return symbol;
    }
}
