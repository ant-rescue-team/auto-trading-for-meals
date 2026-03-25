package com.atm.domain.leaderboard.service;

import com.atm.domain.broker.entity.UserBrokerKey;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.domain.leaderboard.dto.response.LeaderboardStatsResponse;
import com.atm.domain.leaderboard.entity.LeaderboardDailyStatsSnapshot;
import com.atm.domain.leaderboard.repository.LeaderboardDailyStatsSnapshotRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class LeaderboardStatsSnapshotService {

    private static final String DEFAULT_BROKER = "KIS";
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final UserRepository userRepository;
    private final LeaderboardDailyStatsSnapshotRepository statsSnapshotRepository;

    @Transactional
    public void captureDailyStats(LocalDate asOfDate) {
        for (TradingMode mode : List.of(TradingMode.PAPER, TradingMode.LIVE)) {
            captureSingleMode(asOfDate, mode);
        }
    }

    @Transactional(readOnly = true)
    public LeaderboardStatsResponse getLatestStats(String tradingMode) {
        TradingMode mode = TradingMode.from(tradingMode);
        LeaderboardDailyStatsSnapshot snapshot = statsSnapshotRepository
                .findTopByTradingModeOrderByAsOfDateDesc(mode.name())
                .orElse(null);

        if (snapshot == null) {
            return new LeaderboardStatsResponse(mode.name(), 0, BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP), null);
        }
        return new LeaderboardStatsResponse(
                snapshot.getTradingMode(),
                snapshot.getParticipantsCount(),
                snapshot.getDisclosureRate(),
                snapshot.getAsOfDate()
        );
    }

    private void captureSingleMode(LocalDate asOfDate, TradingMode mode) {
        List<UserBrokerKey> keys = userBrokerKeyRepository.findByBrokerAndTradingMode(DEFAULT_BROKER, mode);
        Set<Long> participantUserIds = new LinkedHashSet<>();
        for (UserBrokerKey key : keys) {
            if (key.getUserId() != null) {
                participantUserIds.add(key.getUserId());
            }
        }

        int participantsCount = participantUserIds.size();
        int disclosedCount = 0;

        if (!participantUserIds.isEmpty()) {
            List<User> users = userRepository.findAllById(participantUserIds);
            for (User user : users) {
                boolean disclosed = mode == TradingMode.PAPER
                        ? user.isLeaderboardPublicPaper()
                        : user.isLeaderboardPublicLive();
                if (disclosed) {
                    disclosedCount++;
                }
            }
        }

        BigDecimal disclosureRate = participantsCount == 0
                ? BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP)
                : BigDecimal.valueOf(disclosedCount)
                .multiply(HUNDRED)
                .divide(BigDecimal.valueOf(participantsCount), 1, RoundingMode.HALF_UP);

        LeaderboardDailyStatsSnapshot snapshot = statsSnapshotRepository
                .findByAsOfDateAndTradingMode(asOfDate, mode.name())
                .orElse(null);

        if (snapshot != null) {
            snapshot.updateStats(participantsCount, disclosedCount, disclosureRate);
        } else {
            snapshot = LeaderboardDailyStatsSnapshot.builder()
                    .asOfDate(asOfDate)
                    .tradingMode(mode.name())
                    .participantsCount(participantsCount)
                    .disclosedCount(disclosedCount)
                    .disclosureRate(disclosureRate)
                    .build();
        }

        statsSnapshotRepository.save(snapshot);
        log.info("[LeaderboardStats] snapshot saved - date={}, mode={}, participants={}, disclosed={}, rate={}%",
                asOfDate, mode.name(), participantsCount, disclosedCount, disclosureRate);
    }
}
