package com.atm.domain.community.dto.response;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class LikeStatusResponse {
    @JsonProperty("isLiked")
    private boolean isLiked;
    private int count;
}
