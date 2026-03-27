package com.atm.domain.leaderboard.service;

import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.leaderboard.dto.response.LeaderboardDisclosureResponse;
import com.atm.domain.leaderboard.dto.response.LeaderboardResponse;
import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import com.atm.domain.leaderboard.repository.LeaderboardSnapshotRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.exception.UserErrorCode;
import com.atm.domain.user.repository.UserRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class LeaderboardService {

    private final LeaderboardSnapshotRepository snapshotRepository;
    private final UserRepository userRepository;

    public Page<LeaderboardResponse> getLeaderboard(PeriodType periodType, String sortBy, String tradingMode, Pageable pageable) {
        LocalDate latestDate = Optional.ofNullable(
                        snapshotRepository.findLatestCalculatedAtByPeriodTypeAndTradingMode(periodType, tradingMode)
                )
                .orElse(LocalDate.now());

        Page<LeaderboardSnapshot> snapshots;

        if ("MDD".equalsIgnoreCase(sortBy)) {
            snapshots = snapshotRepository.findVisibleByCalculatedAtAndPeriodTypeAndTradingModeOrderByMddAsc(
                    latestDate, periodType, tradingMode, pageable);
        } else if ("WIN_RATE".equalsIgnoreCase(sortBy)) {
            snapshots = snapshotRepository.findVisibleByCalculatedAtAndPeriodTypeAndTradingModeOrderByWinRateDesc(
                    latestDate, periodType, tradingMode, pageable);
        } else {
            snapshots = snapshotRepository.findVisibleByCalculatedAtAndPeriodTypeAndTradingModeOrderByReturnRateDesc(
                    latestDate, periodType, tradingMode, pageable);
        }

        return snapshots.map(LeaderboardResponse::from);
    }

    public LeaderboardDisclosureResponse getDisclosure(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));
        return new LeaderboardDisclosureResponse(
                user.isLeaderboardPublicPaper(),
                user.isLeaderboardPublicLive()
        );
    }

    @Transactional
    public LeaderboardDisclosureResponse updateDisclosure(Long userId, String tradingMode, boolean isPublic) {
        TradingMode mode = TradingMode.from(tradingMode);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));
        user.updateLeaderboardDisclosure(mode.name(), isPublic);
        return new LeaderboardDisclosureResponse(
                user.isLeaderboardPublicPaper(),
                user.isLeaderboardPublicLive()
        );
    }
}
