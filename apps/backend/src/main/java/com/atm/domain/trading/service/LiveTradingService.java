package com.atm.domain.trading.service;

import com.atm.domain.trading.dto.request.TradingStartRequest;
import com.atm.domain.trading.dto.response.TradingSessionResponse;
import com.atm.domain.trading.entity.LiveTradingAuditLog;
import com.atm.domain.trading.entity.LiveTradingSession;
import com.atm.domain.trading.event.LiveTradingStopEvent;
import com.atm.domain.trading.exception.TradingErrorCode;
import com.atm.domain.trading.repository.LiveTradingSessionRepository;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.exception.BrokerErrorCode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class LiveTradingService {

    private static final List<String> ACTIVE_STATUSES  = List.of("RUNNING", "PAUSED");
    private static final Set<String>  VALID_STOP_TYPES = Set.of("MARKET", "KEEP");
    private static final String DEFAULT_BROKER = "KIS";

    private final LiveTradingSessionRepository sessionRepository;
    private final ApplicationEventPublisher    eventPublisher;
    private final TradingAuditLogService       tradingAuditLogService;
    private final LiveTradingOpeningPlanService openingPlanService;
    private final StrategyDraftRepository      strategyDraftRepository;
    private final UserBrokerKeyRepository      userBrokerKeyRepository;

    /**
     * 자동매매 시작.
     * <p>
     * 정책: 한 유저당 모드별 활성 세션은 최대 1개.
     * <p>
     * - 해당 모드의 활성 세션이 없으면 새 세션을 생성한다.
     * - 해당 모드의 활성 세션이 있으면 새로 만들지 않고 strategy를 즉시 스위칭한다.
     * - 활성 세션이 PAUSED 라면 start 호출 시 RUNNING 으로 복귀한다.
     */
    @Transactional
    public TradingSessionResponse start(Long userId, TradingStartRequest request) {
        TradingMode mode = TradingMode.from(request.tradingMode());
        strategyDraftRepository.findByUserIdAndId(userId, request.strategyId())
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));
        userBrokerKeyRepository.findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        LiveTradingSession activeSession =
                sessionRepository.findFirstByUserIdAndTradingModeAndStatusIn(userId, mode.name(), ACTIVE_STATUSES)
                        .orElse(null);
        if (activeSession != null) {
            Long beforeStrategyId = activeSession.getStrategyId();
            String beforeStatus = activeSession.getStatus();

            applyStartRequest(activeSession, request.strategyId());

            if (!Objects.equals(beforeStrategyId, activeSession.getStrategyId())) {
                tradingAuditLogService.record(
                        userId,
                        activeSession.getId(),
                        activeSession.getStrategyId(),
                        activeSession.getTradingMode(),
                        LiveTradingAuditLog.ACTION_SWITCH_STRATEGY,
                        buildStrategySwitchDetail(userId, beforeStrategyId, activeSession.getStrategyId())
                );
            }
            if ("PAUSED".equals(beforeStatus) && "RUNNING".equals(activeSession.getStatus())) {
                tradingAuditLogService.record(
                        userId,
                        activeSession.getId(),
                        activeSession.getStrategyId(),
                        activeSession.getTradingMode(),
                        LiveTradingAuditLog.ACTION_RESUME,
                        "일시정지 세션 재개"
                );
            }

            log.info("[Trading] 활성 세션 재사용 - userId={}, sessionId={}, strategyId={}, mode={}, status={}",
                    userId,
                    activeSession.getId(),
                    activeSession.getStrategyId(),
                    activeSession.getTradingMode(),
                    activeSession.getStatus());

            refreshOpeningPlanSafely(userId, activeSession);
            return TradingSessionResponse.from(activeSession);
        }

        try {
            LiveTradingSession session = LiveTradingSession.start(
                    userId, request.strategyId(), mode.name());
            session = sessionRepository.saveAndFlush(session); // flush로 즉시 제약 검사

            tradingAuditLogService.record(
                    userId,
                    session.getId(),
                    session.getStrategyId(),
                    session.getTradingMode(),
                    LiveTradingAuditLog.ACTION_START,
                    "자동매매 시작"
            );

            log.info("[Trading] 자동매매 시작 - userId={}, strategyId={}, sessionId={}",
                    userId, request.strategyId(), session.getId());
            refreshOpeningPlanSafely(userId, session);
            return TradingSessionResponse.from(session);

        } catch (DataIntegrityViolationException e) {
            // 동시 시작 충돌 시 이미 생성된 활성 세션을 재사용하고 요청값을 반영한다.
            LiveTradingSession session = sessionRepository
                    .findFirstByUserIdAndTradingModeAndStatusIn(userId, mode.name(), ACTIVE_STATUSES)
                    .orElseThrow(() -> new BusinessException(TradingErrorCode.ALREADY_RUNNING));

            Long beforeStrategyId = session.getStrategyId();
            String beforeStatus = session.getStatus();

            applyStartRequest(session, request.strategyId());

            if (!Objects.equals(beforeStrategyId, session.getStrategyId())) {
                tradingAuditLogService.record(
                        userId,
                        session.getId(),
                        session.getStrategyId(),
                        session.getTradingMode(),
                        LiveTradingAuditLog.ACTION_SWITCH_STRATEGY,
                        buildStrategySwitchDetail(userId, beforeStrategyId, session.getStrategyId())
                );
            }
            if ("PAUSED".equals(beforeStatus) && "RUNNING".equals(session.getStatus())) {
                tradingAuditLogService.record(
                        userId,
                        session.getId(),
                        session.getStrategyId(),
                        session.getTradingMode(),
                        LiveTradingAuditLog.ACTION_RESUME,
                        "일시정지 세션 재개"
                );
            }

            log.info("[Trading] 시작 충돌 재시도 - userId={}, sessionId={}, strategyId={}, mode={}, status={}",
                    userId,
                    session.getId(),
                    session.getStrategyId(),
                    session.getTradingMode(),
                    session.getStatus());

            refreshOpeningPlanSafely(userId, session);
            return TradingSessionResponse.from(session);
        }
    }

    /**
     * 일시정지.
     * RUNNING 세션만 일시정지 가능 (상태 가드는 {@link LiveTradingSession#pause()} 에서 검사).
     */
    @Transactional
    public TradingSessionResponse pause(Long userId, String tradingMode) {
        String mode = normalizeTradingMode(tradingMode);
        LiveTradingSession session = getActiveSessionOrThrow(userId, mode);
        session.pause();
        tradingAuditLogService.record(
                userId,
                session.getId(),
                session.getStrategyId(),
                session.getTradingMode(),
                LiveTradingAuditLog.ACTION_PAUSE,
                "자동매매 일시정지"
        );
        log.info("[Trading] 일시정지 - sessionId={}", session.getId());
        return TradingSessionResponse.from(session);
    }

    /**
     * 재개.
     * PAUSED 세션만 재개 가능 (상태 가드는 {@link LiveTradingSession#resume()} 에서 검사).
     */
    @Transactional
    public TradingSessionResponse resume(Long userId, String tradingMode) {
        String mode = normalizeTradingMode(tradingMode);
        LiveTradingSession session = getActiveSessionOrThrow(userId, mode);
        session.resume();
        tradingAuditLogService.record(
                userId,
                session.getId(),
                session.getStrategyId(),
                session.getTradingMode(),
                LiveTradingAuditLog.ACTION_RESUME,
                "자동매매 재개"
        );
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
     * @param stopType MARKET | KEEP
     */
    @Transactional
    public TradingSessionResponse stop(Long userId, String stopType, String tradingMode) {
        String mode = normalizeTradingMode(tradingMode);
        String type = stopType == null ? "" : stopType.toUpperCase();
        if (!VALID_STOP_TYPES.contains(type)) {
            throw new BusinessException(TradingErrorCode.INVALID_STOP_TYPE);
        }

        LiveTradingSession session = sessionRepository
                .findFirstByUserIdAndTradingModeAndStatusIn(userId, mode, ACTIVE_STATUSES)
                .orElse(null);

        if (session == null) {
            if (!"MARKET".equals(type)) {
                throw new BusinessException(TradingErrorCode.SESSION_NOT_FOUND);
            }
            LiveTradingSession fallbackSession = sessionRepository
                    .findFirstByUserIdAndTradingModeOrderByUpdatedAtDesc(userId, mode)
                    .orElseThrow(() -> new BusinessException(TradingErrorCode.SESSION_NOT_FOUND));

            tradingAuditLogService.record(
                    userId,
                    fallbackSession.getId(),
                    fallbackSession.getStrategyId(),
                    fallbackSession.getTradingMode(),
                    LiveTradingAuditLog.ACTION_STOP,
                    "활성 세션 없음 - 보유분 MARKET 즉시청산 실행"
            );

            eventPublisher.publishEvent(new LiveTradingStopEvent(
                    userId,
                    fallbackSession.getId(),
                    fallbackSession.getStrategyId(),
                    fallbackSession.getTradingMode(),
                    type
            ));

            log.info("[Trading] 활성 세션 없이 MARKET 즉시청산 실행 - userId={}, mode={}, fallbackSessionId={}",
                    userId, mode, fallbackSession.getId());
            return TradingSessionResponse.from(fallbackSession);
        }

        session.stop(type);

        tradingAuditLogService.record(
                userId,
                session.getId(),
                session.getStrategyId(),
                session.getTradingMode(),
                LiveTradingAuditLog.ACTION_STOP,
                "자동매매 중단 (" + type + ")"
        );

        // 트랜잭션 커밋 후 KIS 실행 이벤트 발행 (AFTER_COMMIT 리스너가 수신)
        eventPublisher.publishEvent(new LiveTradingStopEvent(
                userId, session.getId(), session.getStrategyId(), session.getTradingMode(), type));

        log.info("[Trading] 자동매매 중단 - sessionId={}, stopType={}", session.getId(), type);
        return TradingSessionResponse.from(session);
    }

    /**
     * 유저의 활성 세션 조회 (정책상 최대 1개, 하위호환을 위해 리스트 반환)
     */
    @Transactional(readOnly = true)
    public List<TradingSessionResponse> getActiveSessions(Long userId) {
        return sessionRepository.findByUserIdAndStatusIn(userId, ACTIVE_STATUSES)
                .stream()
                .map(TradingSessionResponse::from)
                .toList();
    }

    // ── helpers ───────────────────────────────────────────────

    private void applyStartRequest(LiveTradingSession session, Long strategyId) {
        session.switchStrategy(strategyId);
        if ("PAUSED".equals(session.getStatus())) {
            session.resume();
        }
    }

    private String buildStrategySwitchDetail(Long userId, Long beforeStrategyId, Long afterStrategyId) {
        String beforeName = resolveStrategyLabel(userId, beforeStrategyId);
        String afterName = resolveStrategyLabel(userId, afterStrategyId);
        return "전략 변경: " + beforeName + " -> " + afterName;
    }

    private String resolveStrategyLabel(Long userId, Long strategyId) {
        if (strategyId == null) {
            return "미지정";
        }
        return strategyDraftRepository.findByUserIdAndId(userId, strategyId)
                .map(strategy -> strategy.getName() + " (#" + strategyId + ")")
                .orElse("전략#" + strategyId);
    }

    private LiveTradingSession getActiveSessionOrThrow(Long userId, String tradingMode) {
        return sessionRepository
                .findFirstByUserIdAndTradingModeAndStatusIn(userId, tradingMode, ACTIVE_STATUSES)
                .orElseThrow(() -> new BusinessException(TradingErrorCode.SESSION_NOT_FOUND));
    }

    private String normalizeTradingMode(String tradingMode) {
        return TradingMode.from(tradingMode).name();
    }

    private void refreshOpeningPlanSafely(Long userId, LiveTradingSession session) {
        try {
            int enqueuedCount = openingPlanService.refreshOpeningBuyPlan(userId, session);
            log.info("[Trading] 익일 주문안 갱신 - userId={}, sessionId={}, enqueued={}",
                    userId, session.getId(), enqueuedCount);
        } catch (Exception e) {
            log.warn("[Trading] 익일 주문안 갱신 실패 - userId={}, sessionId={}, message={}",
                    userId, session != null ? session.getId() : null, e.getMessage(), e);
        }
    }
}
