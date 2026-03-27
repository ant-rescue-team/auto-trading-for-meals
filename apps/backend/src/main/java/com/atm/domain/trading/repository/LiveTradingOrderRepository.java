package com.atm.domain.trading.repository;

import com.atm.domain.trading.entity.LiveTradingOrder;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;

public interface LiveTradingOrderRepository extends JpaRepository<LiveTradingOrder, Long> {

    List<LiveTradingOrder> findBySessionIdOrderByRequestedAtDesc(Long sessionId, Pageable pageable);

    List<LiveTradingOrder> findByUserIdOrderByRequestedAtDesc(Long userId, Pageable pageable);

    List<LiveTradingOrder> findByUserIdAndTradingModeOrderByRequestedAtDesc(
            Long userId,
            String tradingMode,
            Pageable pageable
    );

    @Query("""
            select o
            from LiveTradingOrder o
            where o.status = :status
            order by case when o.tradingMode = 'LIVE' then 0 else 1 end asc,
                     o.sentAt asc
            """)
    List<LiveTradingOrder> findByStatusOrderByLiveFirstSentAtAsc(
            @Param("status") String status,
            Pageable pageable
    );

    List<LiveTradingOrder> findBySessionIdAndStatusIn(Long sessionId, List<String> statuses);

    List<LiveTradingOrder> findBySessionIdAndOrderTypeAndStatusIn(
            Long sessionId,
            String orderType,
            List<String> statuses
    );

    List<LiveTradingOrder> findBySessionIdAndDispatchModeAndStatusIn(
            Long sessionId,
            String dispatchMode,
            List<String> statuses
    );

    List<LiveTradingOrder> findBySessionIdAndDispatchModeAndOrderTypeInAndScheduledAtGreaterThanEqualAndScheduledAtLessThan(
            Long sessionId,
            String dispatchMode,
            List<String> orderTypes,
            OffsetDateTime scheduledAtFrom,
            OffsetDateTime scheduledAtTo
    );

    boolean existsBySessionIdAndOrderTypeAndStatusInAndScheduledAtGreaterThanEqualAndScheduledAtLessThan(
            Long sessionId,
            String orderType,
            List<String> statuses,
            OffsetDateTime scheduledAtFrom,
            OffsetDateTime scheduledAtTo
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select o
            from LiveTradingOrder o
            where o.status = 'PENDING'
              and o.dispatchMode = :dispatchMode
              and (o.scheduledAt is null or o.scheduledAt <= :now)
            order by case when o.tradingMode = 'LIVE' then 0 else 1 end asc,
                     o.priority desc,
                     o.requestedAt asc
            """)
    List<LiveTradingOrder> findPendingForDispatch(
            @Param("dispatchMode") String dispatchMode,
            @Param("now") OffsetDateTime now,
            Pageable pageable
    );
}
