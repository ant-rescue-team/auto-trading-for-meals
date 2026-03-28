package com.atm.domain.strategy.service;

import com.atm.domain.strategy.dto.response.StrategyBacktestProgressResponse;
import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.repository.StrategyBacktestRepository;
import com.atm.domain.user.service.UserNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class StrategyBacktestProgressSseService {

    private static final Set<String> TERMINAL_STATUSES = Set.of("COMPLETED", "FAILED", "CANCELED", "CANCELLED");
    private static final String HEARTBEAT_EVENT_NAME = "keepalive";

    private final StrategyBacktestRepository strategyBacktestRepository;
    private final UserNotificationService userNotificationService;
    private final Map<String, Map<String, SseEmitter>> emittersByBacktest = new ConcurrentHashMap<>();
    private final Map<Long, Map<String, SseEmitter>> emittersByUser = new ConcurrentHashMap<>();
    private final Map<String, StrategyBacktestProgressResponse> latestByBacktest = new ConcurrentHashMap<>();

    public Registration register(String backtestId) {
        String normalizedBacktestId = normalizeBacktestId(backtestId);
        if (normalizedBacktestId == null) {
            throw new IllegalArgumentException("backtestId is required");
        }
        String emitterId = UUID.randomUUID().toString();
        SseEmitter emitter = new SseEmitter(0L);
        emittersByBacktest.computeIfAbsent(normalizedBacktestId, ignored -> new ConcurrentHashMap<>())
                .put(emitterId, emitter);

        StrategyBacktestProgressResponse initial = latestByBacktest.computeIfAbsent(
                normalizedBacktestId,
                this::snapshotFromDatabase
        );
        sendToEmitter(emitter, "progress", initial);
        sendHeartbeatToEmitter(emitter);

        return new Registration(normalizedBacktestId, emitterId, emitter);
    }

    public void unregister(String backtestId, String emitterId) {
        String normalizedBacktestId = normalizeBacktestId(backtestId);
        if (normalizedBacktestId == null || emitterId == null || emitterId.isBlank()) {
            return;
        }

        Map<String, SseEmitter> emitters = emittersByBacktest.get(normalizedBacktestId);
        if (emitters == null) {
            return;
        }

        emitters.remove(emitterId);
        if (emitters.isEmpty()) {
            emittersByBacktest.remove(normalizedBacktestId);
        }
    }

    public UserRegistration registerUser(Long userId) {
        Long normalizedUserId = normalizeUserId(userId);
        if (normalizedUserId == null) {
            throw new IllegalArgumentException("userId is required");
        }
        String emitterId = UUID.randomUUID().toString();
        SseEmitter emitter = new SseEmitter(0L);
        emittersByUser.computeIfAbsent(normalizedUserId, ignored -> new ConcurrentHashMap<>())
                .put(emitterId, emitter);
        sendHeartbeatToEmitter(emitter);
        return new UserRegistration(normalizedUserId, emitterId, emitter);
    }

    public void unregisterUser(Long userId, String emitterId) {
        Long normalizedUserId = normalizeUserId(userId);
        if (normalizedUserId == null || emitterId == null || emitterId.isBlank()) {
            return;
        }

        Map<String, SseEmitter> emitters = emittersByUser.get(normalizedUserId);
        if (emitters == null) {
            return;
        }

        emitters.remove(emitterId);
        if (emitters.isEmpty()) {
            emittersByUser.remove(normalizedUserId);
        }
    }

    public void publishProgress(
            StrategyBacktest backtest,
            String status,
            String message,
            LocalDate currentDate,
            int processedTradingDays,
            int totalTradingDays
    ) {
        if (backtest == null || backtest.getPublicId() == null) {
            return;
        }

        String backtestPublicId = backtest.getPublicId();
        String normalizedStatus = normalizeStatus(status);
        Long userId = resolveUserIdSafe(backtestPublicId, backtest);
        int normalizedTotal = Math.max(totalTradingDays, 0);
        int normalizedProcessed = Math.max(Math.min(processedTradingDays, normalizedTotal), 0);
        int percent = calculatePercent(normalizedStatus, normalizedProcessed, normalizedTotal);

        StrategyBacktestProgressResponse payload = StrategyBacktestProgressResponse.builder()
                .backtestId(backtestPublicId)
                .status(normalizedStatus)
                .message(message)
                .startDate(backtest.getStartDate() != null ? backtest.getStartDate().toString() : null)
                .endDate(backtest.getEndDate() != null ? backtest.getEndDate().toString() : null)
                .currentDate(currentDate != null ? currentDate.toString() : null)
                .processedTradingDays(normalizedProcessed)
                .totalTradingDays(normalizedTotal)
                .progressPercent(percent)
                .updatedAt(OffsetDateTime.now().toString())
                .build();

        if (TERMINAL_STATUSES.contains(normalizedStatus)) {
            String strategyName = resolveStrategyNameSafe(backtestPublicId, backtest);
            try {
                userNotificationService.createBacktestTerminalNotification(
                        userId,
                        backtestPublicId,
                        strategyName,
                        normalizedStatus,
                        message
                );
            } catch (Exception exception) {
                log.warn("[UserNotification] failed to persist terminal notification backtestId={} status={} reason={}",
                        backtestPublicId,
                        normalizedStatus,
                        exception.getMessage());
            }
        }
        broadcast(payload, userId);
    }

    private Long resolveUserIdSafe(String backtestPublicId, StrategyBacktest backtest) {
        try {
            if (backtest != null && backtest.getUser() != null && backtest.getUser().getId() != null) {
                return backtest.getUser().getId();
            }
        } catch (Exception exception) {
            log.debug("[StrategyBacktestProgressSse] failed to resolve user from entity backtestId={} reason={}",
                    backtestPublicId,
                    exception.getMessage());
        }

        return strategyBacktestRepository.findUserIdByPublicId(backtestPublicId).orElse(null);
    }

    private String resolveStrategyNameSafe(String backtestPublicId, StrategyBacktest backtest) {
        try {
            if (backtest != null && backtest.getStrategyDraft() != null) {
                return backtest.getStrategyDraft().getName();
            }
        } catch (Exception exception) {
            log.debug("[StrategyBacktestProgressSse] failed to resolve strategy from entity backtestId={} reason={}",
                    backtestPublicId,
                    exception.getMessage());
        }

        return strategyBacktestRepository.findStrategyNameByPublicId(backtestPublicId).orElse(null);
    }

    private void broadcast(StrategyBacktestProgressResponse payload, Long userId) {
        if (payload == null || payload.getBacktestId() == null) {
            return;
        }
        String backtestId = payload.getBacktestId();
        latestByBacktest.put(backtestId, payload);

        Map<String, SseEmitter> emitters = emittersByBacktest.get(backtestId);
        if (emitters == null || emitters.isEmpty()) {
            broadcastToUserEmitters(userId, payload);
            return;
        }

        for (Map.Entry<String, SseEmitter> entry : emitters.entrySet()) {
            boolean success = sendToEmitter(entry.getValue(), "progress", payload);
            if (!success) {
                emitters.remove(entry.getKey());
            }
        }

        if (emitters.isEmpty()) {
            emittersByBacktest.remove(backtestId);
        }

        broadcastToUserEmitters(userId, payload);

        if (TERMINAL_STATUSES.contains(normalizeStatus(payload.getStatus()))) {
            for (SseEmitter emitter : emitters.values()) {
                try {
                    emitter.complete();
                } catch (Exception ignored) {
                    // no-op
                }
            }
            emittersByBacktest.remove(backtestId);
        }
    }

    private void broadcastToUserEmitters(Long userId, StrategyBacktestProgressResponse payload) {
        Long normalizedUserId = normalizeUserId(userId);
        if (normalizedUserId == null || payload == null) {
            return;
        }

        Map<String, SseEmitter> emitters = emittersByUser.get(normalizedUserId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        for (Map.Entry<String, SseEmitter> entry : emitters.entrySet()) {
            boolean success = sendToEmitter(entry.getValue(), "progress", payload);
            if (!success) {
                emitters.remove(entry.getKey());
            }
        }

        if (emitters.isEmpty()) {
            emittersByUser.remove(normalizedUserId);
        }
    }

    private StrategyBacktestProgressResponse snapshotFromDatabase(String backtestId) {
        return strategyBacktestRepository.findByPublicId(backtestId)
                .map(backtest -> {
                    String status = normalizeStatus(backtest.getStatus());
                    int progress = calculatePercent(status, 0, 0);
                    return StrategyBacktestProgressResponse.builder()
                            .backtestId(backtest.getPublicId())
                            .status(status)
                            .message(defaultMessageByStatus(status))
                            .startDate(backtest.getStartDate() != null ? backtest.getStartDate().toString() : null)
                            .endDate(backtest.getEndDate() != null ? backtest.getEndDate().toString() : null)
                            .currentDate(null)
                            .processedTradingDays(0)
                            .totalTradingDays(0)
                            .progressPercent(progress)
                            .updatedAt(OffsetDateTime.now().toString())
                            .build();
                })
                .orElseGet(() -> StrategyBacktestProgressResponse.builder()
                        .backtestId(backtestId)
                        .status("UNKNOWN")
                        .message("백테스트 상태를 확인 중입니다.")
                        .processedTradingDays(0)
                        .totalTradingDays(0)
                        .progressPercent(0)
                        .updatedAt(OffsetDateTime.now().toString())
                        .build());
    }

    private boolean sendToEmitter(SseEmitter emitter, String eventName, StrategyBacktestProgressResponse payload) {
        try {
            emitter.send(SseEmitter.event().name(eventName).data(payload));
            return true;
        } catch (java.io.IOException e) {
            return false;
        } catch (Exception e) {
            log.debug("[StrategyBacktestProgressSse] send failed: {}", e.getMessage());
            return false;
        }
    }

    @Scheduled(fixedDelayString = "${app.sse.heartbeat-interval-ms:25000}")
    public void sendHeartbeat() {
        emittersByBacktest.forEach((backtestId, emitters) -> {
            sendHeartbeatToEmitters(emitters);
            if (emitters.isEmpty()) {
                emittersByBacktest.remove(backtestId);
            }
        });

        emittersByUser.forEach((userId, emitters) -> {
            sendHeartbeatToEmitters(emitters);
            if (emitters.isEmpty()) {
                emittersByUser.remove(userId);
            }
        });
    }

    private void sendHeartbeatToEmitters(Map<String, SseEmitter> emitters) {
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        for (Map.Entry<String, SseEmitter> entry : emitters.entrySet()) {
            boolean success = sendHeartbeatToEmitter(entry.getValue());
            if (!success) {
                emitters.remove(entry.getKey());
            }
        }
    }

    private boolean sendHeartbeatToEmitter(SseEmitter emitter) {
        try {
            emitter.send(SseEmitter.event().name(HEARTBEAT_EVENT_NAME).data(OffsetDateTime.now().toString()));
            return true;
        } catch (java.io.IOException e) {
            return false;
        } catch (Exception e) {
            log.debug("[StrategyBacktestProgressSse] heartbeat send failed: {}", e.getMessage());
            return false;
        }
    }

    private int calculatePercent(String status, int processedTradingDays, int totalTradingDays) {
        if ("COMPLETED".equals(status) || "FAILED".equals(status) || "CANCELED".equals(status) || "CANCELLED".equals(status)) {
            return 100;
        }
        if (totalTradingDays <= 0) {
            if ("RUNNING".equals(status)) return 1;
            if ("RECEIVED".equals(status) || "QUEUED".equals(status) || "PENDING".equals(status)) return 0;
            return 0;
        }
        int percent = (int) Math.floor((processedTradingDays * 100.0) / totalTradingDays);
        return Math.max(0, Math.min(99, percent));
    }

    private String defaultMessageByStatus(String status) {
        return switch (status) {
            case "RECEIVED", "QUEUED", "PENDING" -> "요청 접수";
            case "RUNNING" -> "백테스트 계산 중";
            case "COMPLETED" -> "백테스트완료!";
            case "FAILED" -> "백테스트 실패";
            case "CANCELED", "CANCELLED" -> "백테스트가 취소되었습니다.";
            default -> "진행 상태 확인 중";
        };
    }

    private String normalizeStatus(String status) {
        if (status == null || status.isBlank()) {
            return "UNKNOWN";
        }
        return status.trim().toUpperCase();
    }

    private String normalizeBacktestId(String backtestId) {
        if (backtestId == null) {
            return null;
        }
        String normalized = backtestId.trim();
        return normalized.isEmpty() ? null : normalized;
    }

    private Long normalizeUserId(Long userId) {
        if (userId == null || userId <= 0L) {
            return null;
        }
        return userId;
    }

    public record Registration(String backtestId, String emitterId, SseEmitter emitter) {
    }

    public record UserRegistration(Long userId, String emitterId, SseEmitter emitter) {
    }
}
