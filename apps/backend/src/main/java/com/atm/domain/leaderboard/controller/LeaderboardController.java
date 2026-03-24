package com.atm.domain.leaderboard.controller;

import com.atm.domain.leaderboard.dto.response.LeaderboardResponse;
import com.atm.domain.leaderboard.entity.PeriodType;
import com.atm.domain.leaderboard.service.LeaderboardService;
import com.atm.domain.leaderboard.service.LeaderboardBatchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/leaderboards")
@RequiredArgsConstructor
public class LeaderboardController {

    private final LeaderboardService leaderboardService;
    private final LeaderboardBatchService batchService;

    @GetMapping
    public ResponseEntity<Page<LeaderboardResponse>> getLeaderboard(
            @RequestParam(defaultValue = "ALL_TIME") PeriodType periodType,
            @RequestParam(defaultValue = "RETURN_RATE") String sortBy,
            @RequestParam(defaultValue = "PAPER") String tradingMode,
            @PageableDefault(size = 20) Pageable pageable) {

        // MDD나 승률 정렬 시 무조건 ALL_TIME으로 강제 처리 (B방식)
        if ("MDD".equalsIgnoreCase(sortBy) || "WIN_RATE".equalsIgnoreCase(sortBy)) {
            periodType = PeriodType.ALL_TIME;
        }

        Page<LeaderboardResponse> response = leaderboardService.getLeaderboard(periodType, sortBy, tradingMode.toUpperCase(), pageable);
        return ResponseEntity.ok(response);
    }

    // 개발/테스트용 강제 배치 실행 API
    @PostMapping("/test-batch")
    public ResponseEntity<String> testTriggerBatch() {
        batchService.generateSnapshots(java.time.LocalDate.now());
        return ResponseEntity.ok("Leaderboard snapshot batch successfully generated for today.");
    }
}
