package com.atm.domain.marketdata.repository;

import com.atm.domain.marketdata.entity.FundamentalSnapshotDaily;
import com.atm.domain.marketdata.entity.FundamentalSnapshotDailyId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface FundamentalSnapshotDailyRepository
                extends JpaRepository<FundamentalSnapshotDaily, FundamentalSnapshotDailyId> {

        /**
         * 각 연도별 마지막 거래일의 스냅샷을 조회합니다.
         * subquery로 연도별 max(trade_date)를 구한 뒤 해당 row만 반환합니다.
         */
        @Query(value = "SELECT * FROM (" +
                        "  SELECT *, ROW_NUMBER() OVER (" +
                        "    PARTITION BY symbol_id, date_trunc('year', trade_date)" +
                        "    ORDER BY trade_date DESC" +
                        "  ) AS rn " +
                        "  FROM fundamental_snapshots_daily " +
                        "  WHERE symbol_id = :symbolId " +
                        "    AND trade_date >= make_date(:startYear, 1, 1) " +
                        "    AND trade_date < make_date(:endYear + 1, 1, 1)" +
                        ") t WHERE rn = 1 ORDER BY trade_date ASC", nativeQuery = true)
        List<FundamentalSnapshotDaily> findYearEndSnapshots(
                        @Param("symbolId") Long symbolId,
                        @Param("startYear") int startYear,
                        @Param("endYear") int endYear);

        @Query(value = "SELECT * FROM (" +
                        "  SELECT fsd.*, ROW_NUMBER() OVER (" +
                        "    PARTITION BY fsd.symbol_id ORDER BY fsd.trade_date DESC" +
                        "  ) AS rn " +
                        "  FROM fundamental_snapshots_daily fsd " +
                        "  WHERE fsd.symbol_id IN (:symbolIds) " +
                        "    AND fsd.trade_date <= :tradeDate" +
                        ") t WHERE rn = 1", nativeQuery = true)
        List<FundamentalSnapshotDaily> findLatestSnapshots(
                        @Param("symbolIds") List<Long> symbolIds,
                        @Param("tradeDate") LocalDate tradeDate);
}
