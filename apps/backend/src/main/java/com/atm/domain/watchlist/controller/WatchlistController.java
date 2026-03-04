package com.atm.domain.watchlist.controller;

import com.atm.domain.watchlist.dto.WatchlistItemAddRequest;
import com.atm.domain.watchlist.dto.WatchlistItemResponse;
import com.atm.domain.watchlist.service.WatchlistService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/watchlists")
@RequiredArgsConstructor
public class WatchlistController {

    private final WatchlistService watchlistService;

    /**
     * 관심 종목 목록 조회
     * GET /api/watchlists/items
     */
    @GetMapping("/items")
    public ApiResponse<List<WatchlistItemResponse>> getItems(
            @AuthenticationPrincipal Long userId) {
        return ApiResponse.success(watchlistService.getWatchlistItems(userId));
    }

    /**
     * 관심 종목 추가
     * POST /api/watchlists/items
     */
    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Void> addItem(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody WatchlistItemAddRequest request) {
        watchlistService.addItem(userId, request);
        return ApiResponse.success();
    }

    /**
     * 관심 종목 삭제
     * DELETE /api/watchlists/items/{symbolId}
     */
    @DeleteMapping("/items/{symbolId}")
    public ApiResponse<Void> removeItem(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long symbolId) {
        watchlistService.removeItem(userId, symbolId);
        return ApiResponse.success();
    }
}
