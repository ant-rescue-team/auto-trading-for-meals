package com.atm.domain.trading.service;

import com.atm.domain.trading.dto.request.TradingStartRequest;
import com.atm.domain.trading.dto.response.TradingSessionResponse;
import com.atm.domain.trading.entity.LiveTradingSession;
import com.atm.domain.trading.event.LiveTradingStopEvent;
import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingService {

    private static final List<String> ACTIVE_STATUSES  = List.of("RUNNING", "PAUSED");
    private static final Set<String>  VALID_STOP_TYPES = Set.of("MARKET", "SEQUENTIAL");

    private final LiveTradingSessionRepository sessionRepository;
    private final ApplicationEventPublisher    eventPublisher;

    /**
     * 자동매매 시작.
     * <p>
     * 동일 (user_id, strategy_id) 에 활성 세션이 있으면 ALREADY_RUNNING 예외를 던진다.
     * check-then-act 방식의 레이스 컨디션은 DB Partial Unique Index
     * ({@code uidx_lts_active_user_strategy})로 방지하며,
     * 충돌 시 {@link DataIntegrityViolationException}을 잡아 깔끔하게 변환한다.
     * <p>
     * 서로 다른 strategy_id 는 제약 대상이 아니므로 한 계좌에서 여러 전략 동시 실행이 허용된다.
     */
    @Transactional
    public TradingSessionResponse start(Long userId, TradingStartRequest request) {
        try {
            LiveTradingSession session = LiveTradingSession.start(
                    userId, request.strategyId(), request.tradingMode());
            session = sessionRepository.saveAndFlush(session); // flush로 즉시 제약 검사

            log.info("[Trading] 자동매매 시작 - userId={}, strategyId={}, sessionId={}",
                    userId, request.strategyId(), session.getId());
            return TradingSessionResponse.from(session);

        } catch (DataIntegrityViolationException e) {
            // Partial Unique Index 충돌 → 이미 활성 세션 존재
            throw new BusinessException(TradingErrorCode.ALREADY_RUNNING);
        }
    }

    /**
     * 일시정지.
     * RUNNING 세션만 일시정지 가능 (상태 가드는 {@link LiveTradingSession#pause()} 에서 검사).
     */
    @Transactional
    public TradingSessionResponse pause(Long userId, Long strategyId) {
        LiveTradingSession session = getActiveSessionOrThrow(userId, strategyId);
        session.pause();
        log.info("[Trading] 일시정지 - sessionId={}", session.getId());
        return TradingSessionResponse.from(session);
    }

    /**
     * 재개.
     * PAUSED 세션만 재개 가능 (상태 가드는 {@link LiveTradingSession#resume()} 에서 검사).
     */
    @Transactional
    public TradingSessionResponse resume(Long userId, Long strategyId) {
        LiveTradingSession session = getActiveSessionOrThrow(userId, strategyId);
        session.resume();
        log.info("[Trading] 재개 - sessionId={}", session.getId());
        return TradingSessionResponse.from(session);
    }

    /**
     * 중단.
     * <p>
     * DB 상태(STOPPED) 변경은 현재 트랜잭션에서 커밋하고,
     * KIS 주문 실행은 커밋 완료 후 {@link TradingExecutionService}가 비동기로 처리한다.
     * 이로써 KIS API 오류가 세션 상태 변경 롤백으로 이어지지 않는다.
     *
     * @param stopType MARKET | SEQUENTIAL
     */
    @Transactional
    public TradingSessionResponse stop(Long userId, Long strategyId, String stopType) {
        String type = stopType.toUpperCase();
        if (!VALID_STOP_TYPES.contains(type)) {
            throw new BusinessException(TradingErrorCode.INVALID_STOP_TYPE);
        }

        LiveTradingSession session = getActiveSessionOrThrow(userId, strategyId);
        session.stop(type);

        // 트랜잭션 커밋 후 KIS 실행 이벤트 발행 (AFTER_COMMIT 리스너가 수신)
        eventPublisher.publishEvent(new LiveTradingStopEvent(
                userId, session.getId(), strategyId, session.getTradingMode(), type));

        log.info("[Trading] 자동매매 중단 - sessionId={}, stopType={}", session.getId(), type);
        return TradingSessionResponse.from(session);
    }

    /**
     * 유저의 모든 활성 세션 조회 (대시보드 상태 복원용)
     */
    @Transactional(readOnly = true)
    public List<TradingSessionResponse> getActiveSessions(Long userId) {
        return sessionRepository.findByUserIdAndStatusIn(userId, ACTIVE_STATUSES)
                .stream()
                .map(TradingSessionResponse::from)
                .toList();
    }

    // ── helpers ───────────────────────────────────────────────

    private LiveTradingSession getActiveSessionOrThrow(Long userId, Long strategyId) {
        return sessionRepository
                .findFirstByUserIdAndStrategyIdAndStatusIn(userId, strategyId, ACTIVE_STATUSES)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.SESSION_NOT_FOUND));
    }
}