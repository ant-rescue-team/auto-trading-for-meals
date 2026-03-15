package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import com.atm.domain.symbol.enums.UniverseFilter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface SymbolRepositoryCustom {

    record SectorMajorStat(String sectorMajor, long count) {
    }

    record SectorMinorStat(String sectorMajor, String sectorMinor, long count) {
    }

    Page<Symbol> searchSymbols(String keyword, Market market, List<UniverseFilter> universeFilters, String sectorMajor, Pageable pageable);

    List<SectorMajorStat> findSectorMajorStats(Market market, List<UniverseFilter> universeFilters);

    List<SectorMinorStat> findSectorMinorStats(Market market, List<UniverseFilter> universeFilters);
}
