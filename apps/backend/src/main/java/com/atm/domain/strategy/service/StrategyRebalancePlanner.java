package com.atm.domain.strategy.service;

import com.atm.domain.strategy.dto.StrategyRebalanceCycle;
import com.atm.domain.strategy.entity.StrategyDraft;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class StrategyRebalancePlanner {

    private final StrategySelectionService strategySelectionService;

    public List<StrategySelectionService.CandidateSelection> rankCandidatesForRebalance(
            StrategyDraft draft,
            LocalDate date,
            int maxHoldings,
            Set<Long> excludedSymbolIds
    ) {
        return strategySelectionService.rankPrimaryCandidates(draft, date, maxHoldings).stream()
                .filter(candidate -> excludedSymbolIds == null || !excludedSymbolIds.contains(candidate.symbol().getId()))
                .toList();
    }

    public LocalDate nextRebalanceDate(LocalDate date, String rawCycle) {
        return switch (parseCycle(rawCycle)) {
            case MONTHLY -> date.plusMonths(1);
            case BIMONTHLY -> date.plusMonths(2);
            case QUARTERLY -> date.plusMonths(3);
        };
    }

    StrategyRebalanceCycle parseCycle(String raw) {
        try {
            return StrategyRebalanceCycle.valueOf(raw);
        } catch (Exception ignored) {
            return StrategyRebalanceCycle.MONTHLY;
        }
    }
}
