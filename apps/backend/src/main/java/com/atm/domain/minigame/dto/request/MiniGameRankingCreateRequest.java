package com.atm.domain.minigame.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class MiniGameRankingCreateRequest {

    @NotNull(message = "점수는 필수값입니다.")
    @Min(value = 0, message = "점수는 0 이상이어야 합니다.")
    @Max(value = 999999, message = "점수는 999999 이하여야 합니다.")
    private Integer score;
}
