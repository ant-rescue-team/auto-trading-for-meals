package com.atm.domain.user.dto.response;

public record UserProfileResponse(
        Long id,
        String nickname,
        String provider,
        Long lastViewedSymbolId,
        boolean firstStart) {
}
