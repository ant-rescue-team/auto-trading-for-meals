package com.atm.domain.leaderboard.scheduler;

import com.atm.domain.leaderboard.service.LeaderboardBatchService;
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
