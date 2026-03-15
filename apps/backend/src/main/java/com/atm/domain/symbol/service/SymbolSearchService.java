
package com.atm.domain.symbol.service;

import com.atm.domain.symbol.dto.SymbolSearchResponse;
import com.atm.domain.symbol.dto.SymbolSectorHierarchyResponse;
import com.atm.domain.symbol.dto.SymbolSectorMajorStatResponse;
import com.atm.domain.symbol.dto.SymbolSectorMinorStatResponse;
import com.atm.domain.symbol.enums.Market;
import com.atm.domain.symbol.enums.UniverseFilter;
import com.atm.domain.symbol.exception.SymbolErrorCode;
import com.atm.domain.symbol.repository.SymbolRepository;
import com.atm.domain.symbol.repository.SymbolRepositoryCustom;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashSet;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SymbolSearchService {

    private final SymbolRepositoryCustom symbolRepositoryCustom;
    private final SymbolRepository symbolRepository;

    public Page<SymbolSearchResponse> searchSymbols(
            String keyword,
            String marketStr,
            List<String> universes,
            String sectorMajor,
            Pageable pageable) {

        Market market = parseMarket(marketStr);
        List<UniverseFilter> universeFilters = parseUniverseFilters(universes);
        String normalizedKeyword = keyword == null ? null : keyword.trim();
        String normalizedSectorMajor = sectorMajor == null ? null : sectorMajor.trim().toUpperCase();

        return symbolRepositoryCustom.searchSymbols(
                        normalizedKeyword,
                        market,
                        universeFilters,
                        normalizedSectorMajor,
                        pageable)
                .map(SymbolSearchResponse::from);
    }

    public List<SymbolSectorMajorStatResponse> getSectorMajorStats(String marketStr, List<String> universes) {
        Market market = parseMarket(marketStr);
        List<UniverseFilter> universeFilters = parseUniverseFilters(universes);
        return symbolRepositoryCustom.findSectorMajorStats(market, universeFilters).stream()
                .map(item -> SymbolSectorMajorStatResponse.of(item.sectorMajor(), item.count()))
                .toList();
    }

    public List<SymbolSectorHierarchyResponse> getSectorHierarchy(String marketStr, List<String> universes) {
        Market market = parseMarket(marketStr);
        List<UniverseFilter> universeFilters = parseUniverseFilters(universes);
        List<SymbolRepositoryCustom.SectorMinorStat> rows =
                symbolRepositoryCustom.findSectorMinorStats(market, universeFilters);

        Map<String, List<SymbolRepositoryCustom.SectorMinorStat>> grouped = rows.stream()
                .collect(Collectors.groupingBy(SymbolRepositoryCustom.SectorMinorStat::sectorMajor));

        return grouped.entrySet().stream()
                .map(entry -> {
                    String sectorMajor = entry.getKey();
                    List<SymbolRepositoryCustom.SectorMinorStat> minors = entry.getValue();
                    long majorCount = minors.stream().mapToLong(SymbolRepositoryCustom.SectorMinorStat::count).sum();
                    List<SymbolSectorMinorStatResponse> minorResponses = minors.stream()
                            .map(item -> SymbolSectorMinorStatResponse.of(item.sectorMinor(), item.count()))
                            .sorted(Comparator.comparingLong(SymbolSectorMinorStatResponse::getCount).reversed()
                                    .thenComparing(SymbolSectorMinorStatResponse::getSectorMinor))
                            .toList();
                    return SymbolSectorHierarchyResponse.of(sectorMajor, majorCount, minorResponses);
                })
                .sorted(Comparator.comparingLong(SymbolSectorHierarchyResponse::getCount).reversed()
                        .thenComparing(SymbolSectorHierarchyResponse::getSectorMajor))
                .toList();
    }

    public SymbolSearchResponse getSymbolById(Long symbolId) {
        return symbolRepository.findById(symbolId)
                .map(SymbolSearchResponse::from)
                .orElseThrow(() -> new BusinessException(SymbolErrorCode.SYMBOL_NOT_FOUND));
    }

    private Market parseMarket(String marketStr) {
        if (marketStr == null || marketStr.isBlank()) {
            return null;
        }
        try {
            return Market.valueOf(marketStr.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(SymbolErrorCode.INVALID_MARKET_TYPE);
        }
    }

    private List<UniverseFilter> parseUniverseFilters(List<String> universes) {
        if (universes == null || universes.isEmpty()) {
            return List.of();
        }

        LinkedHashSet<UniverseFilter> parsed = new LinkedHashSet<>();
        for (String raw : universes) {
            if (raw == null || raw.isBlank()) {
                continue;
            }

            String[] tokens = raw.split(",");
            for (String token : tokens) {
                if (token == null || token.isBlank()) {
                    continue;
                }
                try {
                    parsed.add(UniverseFilter.valueOf(token.trim().toUpperCase()));
                } catch (IllegalArgumentException e) {
                    throw new BusinessException(SymbolErrorCode.INVALID_MARKET_TYPE);
                }
            }
        }
        return List.copyOf(parsed);
    }
}
