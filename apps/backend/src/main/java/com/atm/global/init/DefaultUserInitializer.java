package com.atm.global.init;

import com.atm.domain.leaderboard.entity.LeaderboardDailyStatsSnapshot;
import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import com.atm.domain.leaderboard.entity.PeriodType;
import com.atm.domain.leaderboard.repository.LeaderboardDailyStatsSnapshotRepository;
import com.atm.domain.leaderboard.repository.LeaderboardSnapshotRepository;
import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.portfolio.repository.PortfolioAccountRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.watchlist.entity.Watchlist;
import com.atm.domain.watchlist.repository.WatchlistRepository;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Getter
@Component
@RequiredArgsConstructor
public class DefaultUserInitializer implements ApplicationRunner {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";
    private static final String DEFAULT_WATCHLIST_NAME = "Default Watchlist";
    private static final String MOCK_SOCIAL_ID_FORMAT = "dev-mock-user-%03d";
    private static final List<String> MOCK_NICKNAME_POOL = List.of(
            "오지현의차트연구소",
            "서미영의수익곡선",
            "단타스나이퍼",
            "스윙한스푼",
            "배당한줌",
            "현금비중70",
            "눌림목대기중",
            "전고돌파감시",
            "거래량체크",
            "장마감복기",
            "손절은짧게",
            "익절은분할로",
            "월급은ETF로",
            "분할매수중",
            "코스피추종러",
            "리밸런싱데이",
            "실적발표대기",
            "추세매매노트",
            "저평가탐색기",
            "변동성관리반"
    );
    private static final int LEADERBOARD_MOCK_TRIGGER_USER_COUNT = 10;
    private static final int LEADERBOARD_TARGET_USER_COUNT = 20;
    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal BASE_ASSET = new BigDecimal("100000000");

    private final UserRepository userRepository;
    private final WatchlistRepository watchlistRepository;
    private final PortfolioAccountRepository portfolioAccountRepository;
    private final LeaderboardSnapshotRepository leaderboardSnapshotRepository;
    private final LeaderboardDailyStatsSnapshotRepository leaderboardDailyStatsSnapshotRepository;
    private final Environment environment;

    private volatile Long defaultUserId;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        User defaultUser = userRepository.findByProviderAndSocialId(DEFAULT_PROVIDER, DEFAULT_SOCIAL_ID)
                .orElseGet(() -> userRepository.save(User.builder()
                        .provider(DEFAULT_PROVIDER)
                        .socialId(DEFAULT_SOCIAL_ID)
                        .build()));

        watchlistRepository.findByUserId(defaultUser.getId())
                .orElseGet(() -> watchlistRepository.save(Watchlist.builder()
                        .user(defaultUser)
                        .name(DEFAULT_WATCHLIST_NAME)
                        .build()));

        seedMockLeaderboardDataIfNeeded(defaultUser);

        defaultUserId = defaultUser.getId();
        log.info("[DefaultUserInit] default user id={} initialized", defaultUserId);
    }

    private void seedMockLeaderboardDataIfNeeded(User defaultUser) {
        if (!environment.acceptsProfiles(Profiles.of("local"))) {
            return;
        }

        long currentUserCount = userRepository.count();
        if (currentUserCount > LEADERBOARD_MOCK_TRIGGER_USER_COUNT) {
            return;
        }

        int targetSize = LEADERBOARD_TARGET_USER_COUNT;
        List<User> seededUsers = new ArrayList<>(userRepository.findAll());
        int createdUsers = ensureMockUsersToTargetCount(seededUsers, targetSize);

        ensureWatchlist(defaultUser);
        for (User user : seededUsers) {
            ensureWatchlist(user);
        }

        List<User> participants = userRepository.findAll().stream()
                .filter(user -> !user.isDeleted())
                .sorted(Comparator.comparing(User::getId))
                .limit(targetSize)
                .toList();

        if (participants.isEmpty()) {
            return;
        }

        LocalDate asOfDate = LocalDate.now();
        Map<String, List<PortfolioSeed>> seedsByTradingMode = buildPortfolioSeeds(participants);
        for (Map.Entry<String, List<PortfolioSeed>> entry : seedsByTradingMode.entrySet()) {
            String tradingMode = entry.getKey();
            List<PortfolioSeed> seeds = entry.getValue();
            seedSnapshots(asOfDate, tradingMode, seeds);
            seedStatsSnapshot(asOfDate, tradingMode, participants);
        }

        log.info("[DefaultUserInit] mock leaderboard seeded. usersCreated={}, participants={}, asOfDate={}",
                createdUsers, participants.size(), asOfDate);
    }

    private int ensureMockUsersToTargetCount(List<User> users, int targetSize) {
        int created = 0;
        int sequence = 1;

        while (users.size() < targetSize) {
            String socialId = String.format(MOCK_SOCIAL_ID_FORMAT, sequence++);
            if (userRepository.findByProviderAndSocialId(DEFAULT_PROVIDER, socialId).isPresent()) {
                continue;
            }

            String nicknameBase = getMockNicknameBase(sequence - 1);
            User mockUser = userRepository.save(User.builder()
                    .provider(DEFAULT_PROVIDER)
                    .socialId(socialId)
                    .nickname(generateUniqueNickname(nicknameBase))
                    .build());
            users.add(mockUser);
            created++;
        }

        return created;
    }

    private void ensureWatchlist(User user) {
        watchlistRepository.findByUserId(user.getId())
                .orElseGet(() -> watchlistRepository.save(Watchlist.builder()
                        .user(user)
                        .name(DEFAULT_WATCHLIST_NAME)
                        .build()));
    }

    private String getMockNicknameBase(int sequence) {
        int index = Math.max(0, sequence - 1);
        if (index < MOCK_NICKNAME_POOL.size()) {
            return MOCK_NICKNAME_POOL.get(index);
        }
        return "시장탐험가" + (index + 1);
    }

    private String generateUniqueNickname(String base) {
        String candidate = base;
        int suffix = 1;
        while (userRepository.existsByNickname(candidate)) {
            candidate = base + "_" + suffix++;
        }
        return candidate;
    }

    private Map<String, List<PortfolioSeed>> buildPortfolioSeeds(List<User> participants) {
        Map<String, List<PortfolioSeed>> result = new HashMap<>();
        result.put("PAPER", new ArrayList<>());
        result.put("LIVE", new ArrayList<>());

        for (int index = 0; index < participants.size(); index++) {
            User user = participants.get(index);
            result.get("PAPER").add(upsertPortfolioSeed(user, "PAPER", index));
            result.get("LIVE").add(upsertPortfolioSeed(user, "LIVE", index));
        }

        return result;
    }

    private PortfolioSeed upsertPortfolioSeed(User user, String tradingMode, int index) {
        PortfolioAccount account = portfolioAccountRepository
                .findFirstByUser_IdAndTradingModeOrderByUpdatedAtDesc(user.getId(), tradingMode)
                .orElseGet(() -> portfolioAccountRepository.save(PortfolioAccount.builder()
                        .user(user)
                        .tradingMode(tradingMode)
                        .build()));

        BigDecimal returnRate = calculateAllTimeReturn(index, tradingMode);
        BigDecimal winRate = calculateWinRate(index, tradingMode);
        BigDecimal mdd = calculateMdd(index, tradingMode);
        BigDecimal totalAsset = BASE_ASSET
                .multiply(BigDecimal.ONE.add(returnRate.divide(HUNDRED, 8, RoundingMode.HALF_UP)))
                .setScale(4, RoundingMode.HALF_UP);

        account.updatePerformance(totalAsset, returnRate, mdd, winRate);
        portfolioAccountRepository.save(account);
        return new PortfolioSeed(user, account, returnRate, winRate, mdd);
    }

    private BigDecimal calculateAllTimeReturn(int index, String tradingMode) {
        BigDecimal base = "LIVE".equals(tradingMode) ? new BigDecimal("30.0") : new BigDecimal("38.0");
        BigDecimal step = new BigDecimal("2.4");
        BigDecimal noise = BigDecimal.valueOf(index % 3L).multiply(new BigDecimal("0.35"));
        return base.subtract(step.multiply(BigDecimal.valueOf(index))).add(noise)
                .setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateWinRate(int index, String tradingMode) {
        BigDecimal base = "LIVE".equals(tradingMode) ? new BigDecimal("66.0") : new BigDecimal("70.0");
        BigDecimal step = new BigDecimal("1.1");
        BigDecimal value = base.subtract(step.multiply(BigDecimal.valueOf(index)));
        if (value.compareTo(new BigDecimal("35.0")) < 0) {
            value = new BigDecimal("35.0");
        }
        return value.setScale(4, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateMdd(int index, String tradingMode) {
        BigDecimal base = "LIVE".equals(tradingMode) ? new BigDecimal("4.8") : new BigDecimal("3.5");
        BigDecimal step = new BigDecimal("0.75");
        return base.add(step.multiply(BigDecimal.valueOf(index))).setScale(4, RoundingMode.HALF_UP);
    }

    private void seedSnapshots(LocalDate asOfDate, String tradingMode, List<PortfolioSeed> seeds) {
        Map<PeriodType, BigDecimal> multipliers = new EnumMap<>(PeriodType.class);
        multipliers.put(PeriodType.DAILY, new BigDecimal("0.09"));
        multipliers.put(PeriodType.WEEKLY, new BigDecimal("0.28"));
        multipliers.put(PeriodType.MONTHLY, new BigDecimal("0.55"));
        multipliers.put(PeriodType.ALL_TIME, BigDecimal.ONE);

        for (PeriodType periodType : PeriodType.values()) {
            leaderboardSnapshotRepository.deleteByCalculatedAtAndPeriodTypeAndTradingMode(
                    asOfDate, periodType, tradingMode);

            BigDecimal multiplier = multipliers.getOrDefault(periodType, BigDecimal.ONE);
            List<SnapshotSeed> snapshotSeeds = new ArrayList<>();
            for (int i = 0; i < seeds.size(); i++) {
                PortfolioSeed seed = seeds.get(i);
                BigDecimal offset = BigDecimal.valueOf((i % 4L) - 1L).multiply(new BigDecimal("0.27"));
                BigDecimal periodReturn = seed.returnRate()
                        .multiply(multiplier)
                        .add(offset)
                        .setScale(4, RoundingMode.HALF_UP);
                snapshotSeeds.add(new SnapshotSeed(seed, periodReturn));
            }

            snapshotSeeds.sort((a, b) -> {
                int cmp = b.returnRate().compareTo(a.returnRate());
                if (cmp != 0) {
                    return cmp;
                }
                cmp = a.seed().mdd().compareTo(b.seed().mdd());
                if (cmp != 0) {
                    return cmp;
                }
                return b.seed().winRate().compareTo(a.seed().winRate());
            });

            int total = snapshotSeeds.size();
            int rank = 1;
            for (SnapshotSeed snapshotSeed : snapshotSeeds) {
                int prevRank = clampRank(rank + ((rank % 3) - 1), total);
                leaderboardSnapshotRepository.save(LeaderboardSnapshot.builder()
                        .calculatedAt(asOfDate)
                        .periodType(periodType)
                        .tradingMode(tradingMode)
                        .user(snapshotSeed.seed().user())
                        .portfolio(snapshotSeed.seed().account())
                        .returnRate(snapshotSeed.returnRate())
                        .mdd(snapshotSeed.seed().mdd())
                        .winRate(snapshotSeed.seed().winRate())
                        .currentRank(rank)
                        .prevRank(prevRank)
                        .build());
                rank++;
            }
        }
    }

    private int clampRank(int rank, int total) {
        if (total <= 0) {
            return 0;
        }
        if (rank < 1) {
            return 1;
        }
        return Math.min(rank, total);
    }

    private void seedStatsSnapshot(LocalDate asOfDate, String tradingMode, List<User> participants) {
        int participantsCount = participants.size();
        int disclosedCount = 0;
        for (User participant : participants) {
            boolean disclosed = "LIVE".equals(tradingMode)
                    ? participant.isLeaderboardPublicLive()
                    : participant.isLeaderboardPublicPaper();
            if (disclosed) {
                disclosedCount++;
            }
        }

        BigDecimal disclosureRate = participantsCount == 0
                ? BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP)
                : BigDecimal.valueOf(disclosedCount)
                .multiply(HUNDRED)
                .divide(BigDecimal.valueOf(participantsCount), 1, RoundingMode.HALF_UP);

        LeaderboardDailyStatsSnapshot snapshot = leaderboardDailyStatsSnapshotRepository
                .findByAsOfDateAndTradingMode(asOfDate, tradingMode)
                .orElse(null);
        if (snapshot == null) {
            snapshot = LeaderboardDailyStatsSnapshot.builder()
                    .asOfDate(asOfDate)
                    .tradingMode(tradingMode)
                    .participantsCount(participantsCount)
                    .disclosedCount(disclosedCount)
                    .disclosureRate(disclosureRate)
                    .build();
        } else {
            snapshot.updateStats(participantsCount, disclosedCount, disclosureRate);
        }
        leaderboardDailyStatsSnapshotRepository.save(snapshot);
    }

    private record PortfolioSeed(User user, PortfolioAccount account, BigDecimal returnRate, BigDecimal winRate, BigDecimal mdd) {}

    private record SnapshotSeed(PortfolioSeed seed, BigDecimal returnRate) {}
}
