package com.atm.domain.trading.service;

import com.atm.domain.broker.dto.response.BrokerHoldingResponse;
import com.atm.domain.broker.service.BrokerService;
import com.atm.domain.trading.entity.LiveTradingAuditLog;
import com.atm.domain.trading.event.LiveTradingStopEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.ArrayList;
import java.util.List;

/**
 * 자동매매 세션의 외부 실행 로직 처리.
 * <p>
 * DB 트랜잭션 커밋 완료 후({@link TransactionPhase#AFTER_COMMIT}) 비동기로 실행되므로
 * KIS API 호출 실패가 세션 상태 변경 롤백으로 이어지지 않는다.
 * (DB 상태는 이미 STOPPED → 실패 시 별도 재시도 또는 운영 알림으로 처리)
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TradingExecutionService {

    private final BrokerService brokerService;
    private final LiveTradingOrderQueueService orderQueueService;
    private final TradingAuditLogService tradingAuditLogService;

    /**
     * 자동매매 중단 이벤트 수신 → stopType에 따라 KIS 주문 실행.
     *
     * <ul>
     *   <li>MARKET    : 보유 종목 전량 시장가 매도 (KIS 주문 API 호출)</li>
     *   <li>KEEP      : 청산 없이 중지 (보유 종목 유지)</li>
     * </ul>
     */
    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onStop(LiveTradingStopEvent event) {
        log.info("[Execution] 중단 이벤트 수신 - sessionId={}, stopType={}, userId={}",
                event.sessionId(), event.stopType(), event.userId());

        switch (event.stopType()) {
            case "MARKET" -> executeMarketSell(event);
            case "KEEP" -> executeKeepPositionStop(event);
            default -> log.warn("[Execution] 알 수 없는 stopType: {}", event.stopType());
        }
    }

    private void executeMarketSell(LiveTradingStopEvent event) {
        try {
            int canceledCount = orderQueueService.cancelPendingAndQueuedBySession(
                    event.sessionId(),
                    "세션 중단(MARKET)으로 미전송 주문 취소"
            );

            List<BrokerHoldingResponse> holdings = brokerService.getHoldingsForLiquidation(event.userId(), event.tradingMode());
            if (holdings.isEmpty()) {
                log.info("[Execution] MARKET 청산 대상 없음 - userId={}, strategyId={}, canceled={}",
                        event.userId(), event.strategyId(), canceledCount);
                tradingAuditLogService.record(
                        event.userId(),
                        event.sessionId(),
                        event.strategyId(),
                        event.tradingMode(),
                        LiveTradingAuditLog.ACTION_STOP,
                        "MARKET 즉시청산 대상 없음 (취소 주문 " + canceledCount + "건)"
                );
                return;
            }

            long enqueuedCount = 0;
            List<String> enqueuedSymbols = new ArrayList<>();
            for (BrokerHoldingResponse holding : holdings) {
                if (holding.holdingQty() <= 0) {
                    continue;
                }

                orderQueueService.enqueueForceLiquidation(
                        event.sessionId(),
                        event.userId(),
                        event.strategyId(),
                        event.tradingMode(),
                        null,
                        holding.symbolCode(),
                        resolveSymbolName(holding.symbolName(), holding.symbolCode()),
                        holding.holdingQty()
                );
                enqueuedCount++;
                enqueuedSymbols.add(holding.symbolCode());
            }

            String symbolSummary = enqueuedSymbols.isEmpty()
                    ? "-"
                    : String.join(",", enqueuedSymbols);
            log.info("[Execution] MARKET 즉시청산 주문 생성 완료 - sessionId={}, canceled={}, enqueued={}, symbols={}",
                    event.sessionId(), canceledCount, enqueuedCount, symbolSummary);
            tradingAuditLogService.record(
                    event.userId(),
                    event.sessionId(),
                    event.strategyId(),
                    event.tradingMode(),
                    LiveTradingAuditLog.ACTION_STOP,
                    "MARKET 즉시청산 주문 생성 " + enqueuedCount + "건 (취소 주문 " + canceledCount + "건)"
            );
        } catch (Exception e) {
            log.error("[Execution] MARKET 즉시청산 처리 실패 - sessionId={}, message={}",
                    event.sessionId(), e.getMessage(), e);
            tradingAuditLogService.record(
                    event.userId(),
                    event.sessionId(),
                    event.strategyId(),
                    event.tradingMode(),
                    LiveTradingAuditLog.ACTION_STOP,
                    "MARKET 즉시청산 처리 실패: " + trimReason(e.getMessage())
            );
        }
    }

    /**
     * KEEP 중단: 보유 종목은 유지하고, 아직 전송되지 않은 주문만 정리한다.
     */
    private void executeKeepPositionStop(LiveTradingStopEvent event) {
        int canceledCount = orderQueueService.cancelPendingAndQueuedBySession(
                event.sessionId(),
                "세션 중단(KEEP)으로 미전송 주문 취소"
        );
        log.info("[Execution] KEEP 중단 처리 완료 - sessionId={}, canceled={}",
                event.sessionId(), canceledCount);
    }

    private String resolveSymbolName(String symbolName, String fallbackCode) {
        if (symbolName == null || symbolName.isBlank()) {
            return fallbackCode;
        }
        return symbolName.trim();
    }

    private String trimReason(String reason) {
        if (reason == null || reason.isBlank()) {
            return "알 수 없는 오류";
        }
        return reason.length() > 300 ? reason.substring(0, 300) : reason;
    }
}
