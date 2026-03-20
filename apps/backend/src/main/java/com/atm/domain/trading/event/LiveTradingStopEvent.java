package com.atm.domain.trading.event;

/**
 * 자동매매 중단 요청이 DB에 커밋된 직후 발행되는 도메인 이벤트.
 * <p>
 * 트랜잭션 내부에서 KIS API(외부 시스템)를 직접 호출하면
 * ① DB 롤백 시 이미 보낸 주문을 취소할 수 없고
 * ② KIS API 오류 시 세션 상태 변경도 롤백되는 문제가 생긴다.
 * 커밋 후 이벤트로 분리하면 DB 상태 변경과 외부 호출의 결합을 끊을 수 있다.
 *
 * @param userId     세션 소유자
 * @param sessionId  중단된 세션 ID
 * @param strategyId 전략 ID
 * @param tradingMode PAPER | LIVE
 * @param stopType   MARKET | SEQUENTIAL
 */
public record LiveTradingStopEvent(
        Long   userId,
        Long   sessionId,
        Long   strategyId,
        String tradingMode,
        String stopType
) {}