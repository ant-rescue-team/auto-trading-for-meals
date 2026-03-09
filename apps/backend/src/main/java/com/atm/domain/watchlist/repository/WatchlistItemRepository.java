package com.atm.domain.watchlist.repository;

import com.atm.domain.watchlist.dto.WatchlistItemResponse;
import com.atm.domain.watchlist.entity.WatchlistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WatchlistItemRepository extends JpaRepository<WatchlistItem, Long> {

    Optional<WatchlistItem> findByWatchlistIdAndSymbolId(UUID watchlistId, Long symbolId);

    boolean existsByWatchlistIdAndSymbolId(UUID watchlistId, Long symbolId);

    @Query("SELECT new com.atm.domain.watchlist.dto.WatchlistItemResponse(" +
            "i.id, s.id, s.code, s.name, s.market, s.sector, i.createdAt) " +
            "FROM WatchlistItem i JOIN i.symbol s " +
            "WHERE i.watchlist.id = :watchlistId " +
            "ORDER BY i.createdAt DESC")
    List<WatchlistItemResponse> findItemsWithSymbol(@Param("watchlistId") UUID watchlistId);
}
