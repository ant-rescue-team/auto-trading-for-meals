package com.atm.domain.leaderboard.scheduler;

import com.atm.domain.leaderboard.service.LeaderboardBatchService;
import com.atm.domain.leaderboard.service.LeaderboardCashFlowDetectionService;
import com.atm.domain.leaderboard.service.LeaderboardStatsSnapshotService;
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

    // 장 마감 이후(평일 16:10 KST) 외부 입출금 감지 스냅샷 저장
    @Scheduled(cron = "0 10 16 * * MON-FRI", zone = "Asia/Seoul")
    public void runDailyCashFlowDetection() {
        LocalDate today = LocalDate.now();
        try {
            cashFlowDetectionService.detectDailyExternalCashFlow(today);
        } catch (Exception e) {
            log.error("Error occurred while running cash flow detection batch.", e);
        }
    }

    // 매일 자정에 실행 (실제 운영 환경에 맞게 조정 가능)
    @Scheduled(cron = "0 0 0 * * ?")
    public void runDailyLeaderboardBatch() {
        LocalDate today = LocalDate.now();
        log.info("Starting Daily Leaderboard Snapshot Batch for date: {}", today);
        try {
            leaderboardBatchService.generateSnapshots(today);
            log.info("Successfully completed Daily Leaderboard Snapshot Batch.");
        } catch (Exception e) {
            log.error("Error occurred while running Leaderboard Snapshot Batch.", e);
        }
    }
}
