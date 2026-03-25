package com.atm.domain.leaderboard.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record LeaderboardDisclosureUpdateRequest(
        @NotBlank(message = "tradingMode는 필수입니다.")
        String tradingMode,

        @NotNull(message = "isPublic은 필수입니다.")
        Boolean isPublic
) {
}

