package com.atm.domain.minigame.dto.response;

import com.atm.domain.minigame.entity.MiniGameRanking;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class MiniGameRankingResponse {

    private Long id;
    private String nickname;
    private Integer score;
    private LocalDateTime createdAt;

    public static MiniGameRankingResponse from(MiniGameRanking ranking) {
        return MiniGameRankingResponse.builder()
                .id(ranking.getId())
                .nickname(ranking.getUser().getNickname())
                .score(ranking.getScore())
                .createdAt(ranking.getCreatedAt())
                .build();
    }
}
