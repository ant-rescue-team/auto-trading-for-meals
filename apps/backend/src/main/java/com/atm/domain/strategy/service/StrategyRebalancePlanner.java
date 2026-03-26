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
        return rankCandidatesForRebalance(draft, date, maxHoldings, excludedSymbolIds, null);
    }

    public List<StrategySelectionService.CandidateSelection> rankCandidatesForRebalance(
            StrategyDraft draft,
            LocalDate date,
            int maxHoldings,
            Set<Long> excludedSymbolIds,
            StrategySelectionService.PreparedRankingData preparedRankingData
    ) {
        return strategySelectionService.rankPrimaryCandidates(draft, date, maxHoldings, preparedRankingData).stream()
                .filter(candidate -> excludedSymbolIds == null || !excludedSymbolIds.contains(candidate.symbol().getId()))
                .toList();
    }

    public List<StrategySelectionService.CandidateSelection> rankCandidatesForInitialRebalance(
            StrategyDraft draft,
            LocalDate date,
            int maxHoldings,
            Set<Long> excludedSymbolIds
    ) {
        return rankCandidatesForInitialRebalance(draft, date, maxHoldings, excludedSymbolIds, null);
    }

    public List<StrategySelectionService.CandidateSelection> rankCandidatesForInitialRebalance(
            StrategyDraft draft,
            LocalDate date,
            int maxHoldings,
            Set<Long> excludedSymbolIds,
            StrategySelectionService.PreparedRankingData preparedRankingData
    ) {
        return strategySelectionService.rankPrimaryCandidatesWithDiagnostics(draft, date, maxHoldings, preparedRankingData).stream()
                .filter(candidate -> excludedSymbolIds == null || !excludedSymbolIds.contains(candidate.symbol().getId()))
                .toList();
    }

    public StrategySelectionService.PreparedRankingData prepareRankingData(
            StrategyDraft draft,
            LocalDate startDate,
            LocalDate endDate
    ) {
        return strategySelectionService.prepareRankingData(draft, startDate, endDate);
    }

    public LocalDate nextRebalanceDate(LocalDate date, String rawCycle) {
        return switch (parseCycle(rawCycle)) {
            case WEEKLY -> date.plusWeeks(1);
            case BIWEEKLY, SEMI_MONTHLY -> date.plusWeeks(2);
            case MONTHLY -> date.plusMonths(1);
            case EVERY_2_MONTHS, BIMONTHLY -> date.plusMonths(2);
            case QUARTERLY -> date.plusMonths(3);
        };
    }

    StrategyRebalanceCycle parseCycle(String raw) {
        if (raw == null || raw.isBlank()) {
            return StrategyRebalanceCycle.MONTHLY;
        }
        if ("2주".equals(raw) || "BIWEEKLY".equalsIgnoreCase(raw)) {
            return StrategyRebalanceCycle.BIWEEKLY;
        }
        if ("SEMI_MONTHLY".equalsIgnoreCase(raw)) {
            return StrategyRebalanceCycle.SEMI_MONTHLY;
        }
        if ("2개월".equals(raw) || "BIMONTHLY".equalsIgnoreCase(raw)) {
            return StrategyRebalanceCycle.EVERY_2_MONTHS;
        }
        try {
            return StrategyRebalanceCycle.valueOf(raw);
        } catch (Exception ignored) {
            return StrategyRebalanceCycle.MONTHLY;
        }
    }
}
