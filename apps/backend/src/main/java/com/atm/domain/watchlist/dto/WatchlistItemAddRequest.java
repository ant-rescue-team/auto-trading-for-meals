package com.atm.domain.watchlist.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class WatchlistItemAddRequest {

    @NotNull(message = "종목 ID는 필수 입력 값입니다.")
    private Long symbolId;
}
