package com.atm.domain.minigame.dto.response;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class MiniGameScoreSaveResponse {

    private boolean newRecord;
    private Integer previousBestScore;
    private Integer bestScore;
}
