package com.atm.domain.strategy.repository;

import com.atm.domain.strategy.entity.StrategySymbolDailyFeature;
import com.atm.domain.strategy.entity.StrategySymbolDailyFeatureId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface StrategySymbolDailyFeatureRepository extends JpaRepository<StrategySymbolDailyFeature, StrategySymbolDailyFeatureId> {

    List<StrategySymbolDailyFeature> findBySymbolIdInAndTradeDateAndWindowDaysIn(
            List<Long> symbolIds,
            LocalDate tradeDate,
            List<Integer> windowDays
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(nativeQuery = true, value = """
        INSERT INTO strategy_symbol_daily_features (
            symbol_id, trade_date, window_days, close_price, listed_days, 
            median_trade_value_non_null, median_trade_value_positive, recent_min_trade_value_positive
        ) VALUES (
            :symbolId, :tradeDate, :windowDays, :closePrice, :listedDays, 
            :medianNonNull, :medianPositive, :recentMinPositive
        ) ON CONFLICT (symbol_id, trade_date, window_days) DO NOTHING
    """)
    void upsert(
            @Param("symbolId") Long symbolId,
            @Param("tradeDate") LocalDate tradeDate,
            @Param("windowDays") Integer windowDays,
            @Param("closePrice") Double closePrice,
            @Param("listedDays") Integer listedDays,
            @Param("medianNonNull") Double medianNonNull,
            @Param("medianPositive") Double medianPositive,
            @Param("recentMinPositive") Double recentMinPositive
    );
}
