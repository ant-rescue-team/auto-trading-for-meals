package com.atm.domain.leaderboard.service;

import com.atm.domain.leaderboard.dto.response.LeaderboardResponse;
import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import com.atm.domain.leaderboard.repository.LeaderboardSnapshotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class LeaderboardService {

    private final LeaderboardSnapshotRepository snapshotRepository;

    public Page<LeaderboardResponse> getLeaderboard(PeriodType periodType, String sortBy, String tradingMode, Pageable pageable) {
        LocalDate latestDate = snapshotRepository.findTopByOrderByCalculatedAtDesc()
                .map(LeaderboardSnapshot::getCalculatedAt)
                .orElse(LocalDate.now());

        Page<LeaderboardSnapshot> snapshots;

        if ("MDD".equalsIgnoreCase(sortBy)) {
            snapshots = snapshotRepository.findByCalculatedAtAndPeriodTypeAndTradingModeOrderByMddAsc(latestDate, periodType, tradingMode, pageable);
        } else if ("WIN_RATE".equalsIgnoreCase(sortBy)) {
            snapshots = snapshotRepository.findByCalculatedAtAndPeriodTypeAndTradingModeOrderByWinRateDesc(latestDate, periodType, tradingMode, pageable);
        } else {
            snapshots = snapshotRepository.findByCalculatedAtAndPeriodTypeAndTradingModeOrderByReturnRateDesc(latestDate, periodType, tradingMode, pageable);
        }

        return snapshots.map(LeaderboardResponse::from);
    }
}
