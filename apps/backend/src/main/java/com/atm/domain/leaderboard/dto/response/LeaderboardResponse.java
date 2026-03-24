package com.atm.domain.leaderboard.dto.response;

import com.atm.domain.leaderboard.entity.LeaderboardSnapshot;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
public class LeaderboardResponse {

    private Long userId;
    private String nickname;
    private Long portfolioId;
    private String tradingMode;

    private Integer currentRank;
    private Integer prevRank;
    private Integer rankChange; // 양수: 상승, 음수: 하락, 0: 변동없음 (prevRank가 0이면 신규진입이므로 null 등으로 처리 가능)

    private BigDecimal returnRate;
    private BigDecimal mdd;
    private BigDecimal winRate;

    public static LeaderboardResponse from(LeaderboardSnapshot snapshot) {
        Integer rankChangeLocal = 0;
        if (snapshot.getPrevRank() != null && snapshot.getPrevRank() > 0) {
            rankChangeLocal = snapshot.getPrevRank() - snapshot.getCurrentRank();
        } else {
            rankChangeLocal = null; // 신규 진입을 의미
        }

        return LeaderboardResponse.builder()
                .userId(snapshot.getUser().getId())
                .nickname(snapshot.getUser().getNickname())
                .portfolioId(snapshot.getPortfolio().getId())
                .tradingMode(snapshot.getTradingMode())
                .currentRank(snapshot.getCurrentRank())
                .prevRank(snapshot.getPrevRank())
                .rankChange(rankChangeLocal)
                .returnRate(snapshot.getReturnRate())
                .mdd(snapshot.getMdd())
                .winRate(snapshot.getWinRate())
                .build();
    }
}
