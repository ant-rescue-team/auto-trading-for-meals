package com.atm.domain.leaderboard.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;

public record LeaderboardStatsResponse(
        String tradingMode,
        int participantsCount,
        BigDecimal disclosureRate,
        LocalDate asOfDate
) {
}

