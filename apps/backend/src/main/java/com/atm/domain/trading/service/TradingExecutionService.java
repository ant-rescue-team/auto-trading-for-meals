package com.atm.domain.trading.service;

import com.atm.domain.trading.event.LiveTradingStopEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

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

    /**
     * 자동매매 중단 이벤트 수신 → stopType에 따라 KIS 주문 실행.
     *
     * <ul>
     *   <li>MARKET    : 보유 종목 전량 시장가 매도 (KIS 주문 API 호출)</li>
     *   <li>SEQUENTIAL: 전략 스케줄러에 위임 — 다음 틱에서 매도 신호 발생 시 처리</li>
     * </ul>
     */
    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onStop(LiveTradingStopEvent event) {
        log.info("[Execution] 중단 이벤트 수신 - sessionId={}, stopType={}, userId={}",
                event.sessionId(), event.stopType(), event.userId());

        switch (event.stopType()) {
            case "MARKET"     -> executeMarketSell(event);
            case "SEQUENTIAL" -> scheduleSequentialSell(event);
            default           -> log.warn("[Execution] 알 수 없는 stopType: {}", event.stopType());
        }
    }

    /**
     * MARKET 중단: 보유 종목 전량을 즉시 시장가 매도.
     * TODO: BrokerService.getHoldings() 조회 후 각 종목에 대해 KIS 주문 API 호출
     */
    private void executeMarketSell(LiveTradingStopEvent event) {
        log.info("[Execution] MARKET 전량 매도 실행 예정 - userId={}, strategyId={}",
                event.userId(), event.strategyId());
        // TODO: brokerService.getHoldings(userId, tradingMode) → 각 holding에 대해 KIS 시장가 주문
    }

    /**
     * SEQUENTIAL 중단: 전략 스케줄러가 다음 실행 사이클에서 포지션을 청산하도록 위임.
     * 세션 상태가 이미 STOPPED이므로 스케줄러는 해당 세션을 조회하지 않아 자연스럽게 종료된다.
     */
    private void scheduleSequentialSell(LiveTradingStopEvent event) {
        log.info("[Execution] SEQUENTIAL 순차 청산 위임 - sessionId={}", event.sessionId());
        // 스케줄러는 RUNNING 세션만 처리하므로 별도 작업 없이 자연 종료.
    }
}