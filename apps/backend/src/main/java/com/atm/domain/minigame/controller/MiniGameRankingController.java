package com.atm.domain.minigame.controller;

import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.domain.minigame.dto.request.MiniGameRankingCreateRequest;
import com.atm.domain.minigame.dto.response.MiniGameRankingResponse;
import com.atm.domain.minigame.dto.response.MiniGameScoreSaveResponse;
import com.atm.domain.minigame.service.MiniGameRankingService;
import com.atm.global.exception.BusinessException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/minigame-rankings")
@RequiredArgsConstructor
public class MiniGameRankingController {

    private final MiniGameRankingService miniGameRankingService;

    @GetMapping
    public List<MiniGameRankingResponse> getRankings(
            @RequestParam(defaultValue = "10") int limit
    ) {
        return miniGameRankingService.getRankings(limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MiniGameScoreSaveResponse createRanking(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody MiniGameRankingCreateRequest request
    ) {
        return miniGameRankingService.createRanking(requireUserId(userId), request);
    }

    private Long requireUserId(Long userId) {
        if (userId == null) {
            throw new BusinessException(AuthErrorCode.AUTHENTICATION_REQUIRED);
        }
        return userId;
    }
}
