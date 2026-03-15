package com.atm.domain.symbol.controller;

import com.atm.domain.symbol.dto.SymbolSearchResponse;
import com.atm.domain.symbol.dto.SymbolSectorHierarchyResponse;
import com.atm.domain.symbol.dto.SymbolSectorMajorStatResponse;
import com.atm.domain.symbol.service.SymbolSearchService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/symbols")
@RequiredArgsConstructor
public class SymbolController {

    private final SymbolSearchService symbolSearchService;

    /**
     * 종목 검색
     * GET /api/symbols/search?q={keyword}&market={KOSPI|KOSDAQ}&page=0&size=10
     */
    @GetMapping("/search")
    public ApiResponse<Page<SymbolSearchResponse>> searchSymbols(
            @RequestParam(value = "q", required = false) String keyword,
            @RequestParam(value = "market", required = false) String market,
            @RequestParam(value = "universes", required = false) List<String> universes,
            @RequestParam(value = "sectorMajor", required = false) String sectorMajor,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {

        Pageable pageable = PageRequest.of(page, size);
        return ApiResponse.success(
                symbolSearchService.searchSymbols(keyword, market, universes, sectorMajor, pageable));
    }

    @GetMapping("/sector-majors")
    public ApiResponse<List<SymbolSectorMajorStatResponse>> getSectorMajorStats(
            @RequestParam(value = "market", required = false) String market,
            @RequestParam(value = "universes", required = false) List<String> universes) {
        return ApiResponse.success(symbolSearchService.getSectorMajorStats(market, universes));
    }

    @GetMapping("/sector-hierarchy")
    public ApiResponse<List<SymbolSectorHierarchyResponse>> getSectorHierarchy(
            @RequestParam(value = "market", required = false) String market,
            @RequestParam(value = "universes", required = false) List<String> universes) {
        return ApiResponse.success(symbolSearchService.getSectorHierarchy(market, universes));
    }

    @GetMapping("/{symbolId}")
    public ApiResponse<SymbolSearchResponse> getSymbolById(@PathVariable Long symbolId) {
        return ApiResponse.success(symbolSearchService.getSymbolById(symbolId));
    }
}
