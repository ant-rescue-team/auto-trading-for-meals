package com.atm.domain.leaderboard.scheduler;

import com.atm.domain.leaderboard.service.LeaderboardBatchService;
import com.atm.domain.leaderboard.service.LeaderboardCashFlowDetectionService;
import com.atm.domain.leaderboard.service.LeaderboardStatsSnapshotService;
import com.atm.domain.marketdata.scheduler.MarketDataScheduler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

@Slf4j
@Component
@RequiredArgsConstructor
public class LeaderboardScheduler {

    private final LeaderboardBatchService leaderboardBatchService;
    private final LeaderboardCashFlowDetectionService cashFlowDetectionService;
    private final LeaderboardStatsSnapshotService leaderboardStatsSnapshotService;
    private final MarketDataScheduler marketDataScheduler;

    // 매일 16:00 KST 공개율/참여자 통계 스냅샷 저장
    @Scheduled(cron = "0 0 16 * * *", zone = "Asia/Seoul")
    public void runDailyLeaderboardStatsSnapshot() {
        LocalDate today = LocalDate.now();
        try {
            leaderboardStatsSnapshotService.captureDailyStats(today);
        } catch (Exception e) {
            log.error("Error occurred while running leaderboard stats snapshot batch.", e);
        }
    }

    // 장 마감 이후(평일 16:10 KST) 일별 자산 스냅샷 + 외부 입출금 감지 스냅샷 저장
    @Scheduled(cron = "0 10 16 * * MON-FRI", zone = "Asia/Seoul")
    public void runDailyCashFlowDetection() {
        LocalDate today = LocalDate.now();
        try {
            leaderboardBatchService.captureDailyCloseSnapshots(today);
        } catch (Exception e) {
            log.error("Error occurred while running daily close snapshot batch.", e);
        }
        try {
            cashFlowDetectionService.detectDailyExternalCashFlow(today);
        } catch (Exception e) {
            log.error("Error occurred while running cash flow detection batch.", e);
        }
    }

    // 장 마감 스냅샷 적재 이후(평일 16:12 KST) 리더보드 스냅샷 생성
    @Scheduled(cron = "0 12 16 * * MON-FRI", zone = "Asia/Seoul")
    public void runDailyLeaderboardBatch() {
        LocalDate today = LocalDate.now();
        log.info("Starting Daily Leaderboard Snapshot Batch for date: {}", today);
        try {
            // 16:10 배치에서 이미 브로커 동기화를 수행했으므로 16:12에는 DB 기반으로 스냅샷만 생성
            leaderboardBatchService.generateSnapshots(today, false);
            marketDataScheduler.runPostCloseMinuteRefreshAndTomorrowRebalance(today);
            log.info("Successfully completed Daily Leaderboard Snapshot Batch and post-close market-data batch.");
        } catch (Exception e) {
            log.error("Error occurred while running Leaderboard Snapshot Batch.", e);
        }
    }
}
