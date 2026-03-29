package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.entity.StrategyRule;
import com.atm.domain.strategy.entity.StrategyRuleParam;
import com.atm.domain.strategy.dto.StrategyBacktestRangeMode;
import com.atm.domain.strategy.dto.request.StrategyBacktestRequest;
import com.atm.domain.strategy.dto.request.StrategyBacktestRunRequest;
import com.atm.domain.strategy.dto.response.StrategyBacktestRequestResponse;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyBacktestRepository;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.global.exception.BusinessException;
import org.springframework.beans.factory.annotation.Value;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class StrategyBacktestRequestService {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";
    private static final Duration BACKTEST_LOCK_TTL = Duration.ofMinutes(30);
    private static final int MAX_BACKTEST_YEARS = 5;
    private static final List<String> ACTIVE_STATUSES = List.of("RECEIVED", "RUNNING");
    private static final List<String> REUSABLE_STATUSES = List.of("RECEIVED", "RUNNING", "PREPARED", "COMPLETED");

    private final StrategyBacktestRepository strategyBacktestRepository;
    private final StrategyDraftRepository strategyDraftRepository;
    private final StrategyBacktestAsyncService strategyBacktestAsyncService;
    private final StrategyBacktestProgressSseService strategyBacktestProgressSseService;
    private final UserRepository userRepository;
    private final StringRedisTemplate stringRedisTemplate;
    @Value("${strategy.backtest.reuse-result-enabled:true}")
    private boolean reuseResultEnabled;

    public StrategyBacktestRequestResponse createRequest(Long userId, StrategyBacktestRequest request) {
        User user = resolveOrCreateUser(userId);
        StrategyBacktestRunRequest runRequest = StrategyBacktestRunRequest.builder()
                .strategyId(request.getStrategyId())
                .startDate(request.getStartDate())
                .feeRate(request.getFeeRate())
                .slippageRate(request.getSlippageRate())
                .capital(request.getCapital())
                .rebalanceCycle(request.getRebalanceCycle())
                .maxHoldings(request.getMaxHoldings())
                .backtestRangeMode(resolveRangeMode(request.getBacktestRangeMode()))
                .build();

        StrategyDraft draft = strategyDraftRepository.findByUserIdAndId(user.getId(), runRequest.getStrategyId())
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));
        validateDraftRules(draft);
        String requestHash = buildRequestHash(user.getId(), draft, runRequest);

        if (reuseResultEnabled) {
            var existing = strategyBacktestRepository.findTopByUserIdAndRequestHashAndStatusInOrderByRequestedAtDesc(
                    user.getId(),
                    requestHash,
                    REUSABLE_STATUSES
            );
            if (existing.isPresent()) {
                StrategyBacktest cached = existing.get();
                log.info("[StrategyBacktest] reused existing result userId={} strategyId={} backtestId={} status={}",
                        user.getId(), runRequest.getStrategyId(), cached.getPublicId(), cached.getStatus());
                return toResponse(cached, true);
            }
        }

        String userLockKey = buildUserBacktestLockKey(user.getId());
        Boolean userLocked = stringRedisTemplate.opsForValue().setIfAbsent(userLockKey, "running", BACKTEST_LOCK_TTL);
        if (!Boolean.TRUE.equals(userLocked)) {
            var running = strategyBacktestRepository.findTopByUserIdAndStatusInOrderByRequestedAtDesc(user.getId(), ACTIVE_STATUSES);
            log.warn("[StrategyBacktest] user already has active backtest userId={} activeBacktestId={} activeStatus={}",
                    user.getId(),
                    running.map(StrategyBacktest::getPublicId).orElse("-"),
                    running.map(StrategyBacktest::getStatus).orElse("-"));
            throw new BusinessException(StrategyErrorCode.BACKTEST_USER_ALREADY_RUNNING);
        }

        String requestLockKey = buildBacktestLockKey(requestHash);
        Boolean requestLocked = stringRedisTemplate.opsForValue().setIfAbsent(requestLockKey, "running", BACKTEST_LOCK_TTL);
        if (!Boolean.TRUE.equals(requestLocked)) {
            releaseLocks(List.of(userLockKey));
            log.warn("[StrategyBacktest] duplicated request blocked strategyId={} startDate={} cycle={} maxHoldings={} rangeMode={}",
                    runRequest.getStrategyId(),
                    runRequest.getStartDate(),
                    runRequest.getRebalanceCycle(),
                    runRequest.getMaxHoldings(),
                    runRequest.getBacktestRangeMode());
            throw new BusinessException(StrategyErrorCode.BACKTEST_ALREADY_RUNNING);
        }

        String publicId = UUID.randomUUID().toString();
        OffsetDateTime requestedAt = OffsetDateTime.now();
        LocalDate computedEndDate = resolveEndDate(runRequest);

        StrategyBacktest backtest;
        List<String> lockKeys = List.of(userLockKey, requestLockKey);
        try {
            backtest = strategyBacktestRepository.save(StrategyBacktest.builder()
                    .publicId(publicId)
                    .strategyDraft(draft)
                    .user(user)
                    .status("RECEIVED")
                    .startDate(runRequest.getStartDate())
                    .endDate(computedEndDate)
                    .capital(runRequest.getCapital())
                    .feeRate(runRequest.getFeeRate().doubleValue())
                    .slippageRate(runRequest.getSlippageRate().doubleValue())
                    .rebalanceCycle(runRequest.getRebalanceCycle().name())
                    .maxHoldings(runRequest.getMaxHoldings())
                    .principal(runRequest.getCapital())
                    .requestedAt(requestedAt)
                    .requestHash(requestHash)
                    .strategySnapshotJson(buildStrategySnapshotJson(draft, runRequest, computedEndDate))
                    .build());

            strategyBacktestProgressSseService.publishProgress(
                    backtest,
                    "RECEIVED",
                    "요청 접수",
                    null,
                    0,
                    0
            );

            registerAsyncSimulation(backtest.getId(), lockKeys);
        } catch (RuntimeException exception) {
            releaseLocks(lockKeys);
            throw exception;
        }

        log.info("[StrategyBacktest] request accepted (async) userId={} strategyId={} feeRate={} slippageRate={} rangeMode={} endDate={} backtestId={}",
                user.getId(),
                runRequest.getStrategyId(),
                runRequest.getFeeRate(),
                runRequest.getSlippageRate(),
                runRequest.getBacktestRangeMode(),
                computedEndDate,
                backtest.getPublicId());

        return toResponse(backtest, false);
    }

    public void interruptRequest(Long userId, String backtestPublicId) {
        StrategyBacktest backtest = strategyBacktestRepository.findByPublicIdAndUserId(backtestPublicId, userId)
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.BACKTEST_NOT_FOUND));

        String normalizedStatus = normalizeStatus(backtest.getStatus());
        if (isTerminalStatus(normalizedStatus)) {
            return;
        }

        strategyBacktestAsyncService.requestInterrupt(backtest.getId(), backtest.getPublicId());
        boolean executing = strategyBacktestAsyncService.isExecuting(backtest.getId());

        if (isPendingStatus(normalizedStatus) && !executing) {
            backtest.markCanceled(OffsetDateTime.now());
            strategyBacktestProgressSseService.publishProgress(
                    backtest,
                    "CANCELED",
                    "백테스트가 취소되었습니다.",
                    null,
                    0,
                    0
            );
            strategyBacktestAsyncService.releaseLocks(resolveLockKeys(backtest));
        }
    }

    public void deleteBacktest(Long userId, String backtestPublicId) {
        StrategyBacktest backtest = strategyBacktestRepository.findByPublicIdAndUserId(backtestPublicId, userId)
                .orElseThrow(() -> new BusinessException(StrategyErrorCode.BACKTEST_NOT_FOUND));

        String normalizedStatus = normalizeStatus(backtest.getStatus());
        if ("RUNNING".equals(normalizedStatus) || isPendingStatus(normalizedStatus)) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_WORKSPACE_PAYLOAD,
                    "진행 중인 백테스트는 취소 후 삭제해 주세요."
            );
        }

        strategyBacktestRepository.delete(backtest);
    }

    private void registerAsyncSimulation(Long backtestId, List<String> lockKeys) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatchAsyncSimulation(backtestId, lockKeys);
                }

                @Override
                public void afterCompletion(int status) {
                    if (status != TransactionSynchronization.STATUS_COMMITTED) {
                        releaseLocks(lockKeys);
                    }
                }
            });
            return;
        }
        dispatchAsyncSimulation(backtestId, lockKeys);
    }

    private void dispatchAsyncSimulation(Long backtestId, List<String> lockKeys) {
        try {
            strategyBacktestAsyncService.simulateAsync(backtestId, lockKeys);
        } catch (Exception exception) {
            log.error("[StrategyBacktest] failed to dispatch async simulation - backtestId={}", backtestId, exception);
            strategyBacktestAsyncService.markFailedAndReleaseLock(backtestId, lockKeys);
        }
    }

    private String buildBacktestLockKey(String requestHash) {
        return "strategy:backtest:lock:%s".formatted(requestHash);
    }

    private String buildUserBacktestLockKey(Long userId) {
        return "strategy:backtest:user-lock:%d".formatted(userId);
    }

    private List<String> resolveLockKeys(StrategyBacktest backtest) {
        List<String> lockKeys = new ArrayList<>();
        if (backtest != null && backtest.getUser() != null && backtest.getUser().getId() != null) {
            lockKeys.add(buildUserBacktestLockKey(backtest.getUser().getId()));
        }
        if (backtest != null && hasText(backtest.getRequestHash())) {
            lockKeys.add(buildBacktestLockKey(backtest.getRequestHash()));
        }
        return lockKeys;
    }

    private void releaseLocks(List<String> lockKeys) {
        if (lockKeys == null || lockKeys.isEmpty()) {
            return;
        }
        List<String> filtered = lockKeys.stream()
                .filter(key -> key != null && !key.isBlank())
                .distinct()
                .toList();
        if (filtered.isEmpty()) {
            return;
        }
        stringRedisTemplate.delete(filtered);
    }

    private boolean isPendingStatus(String status) {
        return "RECEIVED".equals(status) || "QUEUED".equals(status) || "PENDING".equals(status);
    }

    private boolean isTerminalStatus(String status) {
        return "COMPLETED".equals(status)
                || "FAILED".equals(status)
                || "CANCELED".equals(status)
                || "CANCELLED".equals(status)
                || "PREPARED".equals(status);
    }

    private String normalizeStatus(String status) {
        if (status == null || status.isBlank()) {
            return "UNKNOWN";
        }
        return status.trim().toUpperCase(Locale.ROOT);
    }

    private StrategyBacktestRangeMode resolveRangeMode(StrategyBacktestRangeMode rangeMode) {
        if (rangeMode == null) {
            return StrategyBacktestRangeMode.FIVE_YEARS;
        }
        return rangeMode == StrategyBacktestRangeMode.TO_TODAY
                ? StrategyBacktestRangeMode.FIVE_YEARS
                : rangeMode;
    }

    private LocalDate resolveEndDate(StrategyBacktestRunRequest runRequest) {
        LocalDate today = LocalDate.now();
        LocalDate startDate = runRequest.getStartDate();
        if (startDate.isAfter(today)) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_WORKSPACE_PAYLOAD,
                    "백테스트 시작일은 오늘 이후일 수 없습니다."
            );
        }

        if (runRequest.getBacktestRangeMode() == StrategyBacktestRangeMode.ONE_YEAR) {
            LocalDate oneYearLater = startDate.plusYears(1);
            return oneYearLater.isAfter(today) ? today : oneYearLater;
        }

        LocalDate fiveYearsLater = startDate.plusYears(MAX_BACKTEST_YEARS);
        return fiveYearsLater.isAfter(today) ? today : fiveYearsLater;
    }

    private String buildStrategySnapshotJson(
            StrategyDraft draft,
            StrategyBacktestRunRequest runRequest,
            LocalDate endDate
    ) {
        return """
                {"strategyId":%d,"strategyName":"%s","startDate":"%s","endDate":"%s","rangeMode":"%s","capital":%d,"rebalanceCycle":"%s","maxHoldings":%d}
                """.formatted(
                draft.getId(),
                escapeJson(draft.getName()),
                runRequest.getStartDate(),
                endDate,
                runRequest.getBacktestRangeMode().name(),
                runRequest.getCapital(),
                runRequest.getRebalanceCycle().name(),
                runRequest.getMaxHoldings()
        ).replaceAll("\\s+", "");
    }

    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private StrategyBacktestRequestResponse toResponse(StrategyBacktest backtest, boolean reused) {
        OffsetDateTime requestedAt = backtest.getRequestedAt();
        OffsetDateTime finishedAt = backtest.getFinishedAt();
        Long elapsedMs = requestedAt != null && finishedAt != null
                ? Duration.between(requestedAt, finishedAt).toMillis()
                : null;
        return StrategyBacktestRequestResponse.builder()
                .requestId(backtest.getPublicId())
                .strategyId(backtest.getStrategyDraft().getId())
                .status(backtest.getStatus())
                .reused(reused)
                .requestedAt(requestedAt != null ? requestedAt.toString() : null)
                .startedAt(requestedAt != null ? requestedAt.toString() : null)
                .finishedAt(finishedAt != null ? finishedAt.toString() : null)
                .elapsedMs(elapsedMs)
                .build();
    }

    private String buildRequestHash(Long userId, StrategyDraft draft, StrategyBacktestRunRequest runRequest) {
        String canonical = buildCanonicalFingerprint(userId, draft, runRequest);
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(canonical.getBytes(StandardCharsets.UTF_8));
            StringBuilder builder = new StringBuilder();
            for (byte value : hash) {
                builder.append(String.format("%02x", value));
            }
            return builder.toString();
        } catch (Exception exception) {
            throw new IllegalStateException("failed to build backtest request hash", exception);
        }
    }

    private String buildCanonicalFingerprint(Long userId, StrategyDraft draft, StrategyBacktestRunRequest runRequest) {
        StringBuilder builder = new StringBuilder();
        builder.append("user=").append(userId).append('|');
        builder.append("strategyId=").append(draft.getId()).append('|');
        builder.append("targetMode=").append(normalizeText(draft.getTargetMode())).append('|');
        builder.append("startDate=").append(runRequest.getStartDate()).append('|');
        builder.append("backtestRangeMode=").append(runRequest.getBacktestRangeMode().name()).append('|');
        builder.append("capital=").append(runRequest.getCapital()).append('|');
        builder.append("feeRate=").append(runRequest.getFeeRate()).append('|');
        builder.append("slippageRate=").append(runRequest.getSlippageRate()).append('|');
        builder.append("rebalanceCycle=").append(runRequest.getRebalanceCycle().name()).append('|');
        builder.append("maxHoldings=").append(runRequest.getMaxHoldings()).append('|');
        builder.append("buyPriority=").append(normalizeText(draft.getPrimaryBuyPriorityCode())).append(':')
                .append(normalizeText(draft.getPrimaryBuyPriorityDirection())).append(':')
                .append(normalizeText(draft.getSecondaryBuyPriorityCode())).append(':')
                .append(normalizeText(draft.getSecondaryBuyPriorityDirection())).append('|');

        builder.append("markets=");
        draft.getScopeMarkets().stream()
                .map(scope -> normalizeText(scope.getMarket()))
                .sorted()
                .forEach(value -> builder.append(value).append(','));
        builder.append('|');

        builder.append("sectorMajors=");
        draft.getScopeSectorMajors().stream()
                .map(scope -> normalizeText(scope.getSectorMajor()))
                .sorted()
                .forEach(value -> builder.append(value).append(','));
        builder.append('|');

        builder.append("sectors=");
        draft.getScopeSectors().stream()
                .map(scope -> normalizeText(scope.getSectorMajor()) + "::" + normalizeText(scope.getSector()))
                .sorted()
                .forEach(value -> builder.append(value).append(','));
        builder.append('|');

        builder.append("symbols=");
        draft.getScopeSymbols().stream()
                .map(scope -> "%s:%s".formatted(
                        scope.getSymbolId() != null ? scope.getSymbolId() : -1L,
                        normalizeText(scope.getCode())
                ))
                .sorted()
                .forEach(value -> builder.append(value).append(','));
        builder.append('|');

        builder.append("rules=");
        draft.getRules().stream()
                .sorted(Comparator
                        .comparing((StrategyRule rule) -> canonicalSection(rule))
                        .thenComparing(StrategyRule::getRuleOrder)
                        .thenComparing(rule -> normalizeText(rule.getTemplateCode()))
                        .thenComparing(rule -> normalizeText(rule.getExpression())))
                .forEach(rule -> {
                    builder.append(canonicalSection(rule)).append(':')
                            .append(rule.isEnabled()).append(':')
                            .append(normalizeText(rule.getTemplateCode())).append(':')
                            .append(normalizeText(rule.getExpression())).append('[');
                    rule.getParams().stream()
                            .sorted(Comparator.comparingInt(StrategyRuleParam::getParamOrder))
                            .forEach(param -> builder.append(param.getParamOrder()).append('=')
                                    .append(normalizeText(param.getKey())).append('=')
                                    .append(normalizeText(param.getType())).append('=')
                                    .append(normalizeText(param.getValue())).append('=')
                                    .append(normalizeText(param.getUnit())).append(';'));
                    builder.append("]|");
                });
        return builder.toString();
    }

    private String canonicalSection(StrategyRule rule) {
        String section = normalizeText(rule.getSection()).toLowerCase(Locale.ROOT);
        if (List.of("universe", "entry", "regime", "sizing", "exit").contains(section)) {
            return section;
        }
        throw new BusinessException(
                StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                "invalid rule section for hashing: " + rule.getSection()
        );
    }

    private void validateDraftRules(StrategyDraft draft) {
        boolean riskPerTradeEnabled = false;
        boolean atrStopEnabled = false;

        for (StrategyRule rule : draft.getRules()) {
            String section = canonicalSection(rule);
            String templateCode = normalizeText(rule.getTemplateCode()).toLowerCase(Locale.ROOT);
            boolean valid = switch (section) {
                case "universe" -> templateCode.startsWith("entry-");
                case "entry" -> templateCode.startsWith("ranking-");
                case "regime" -> templateCode.startsWith("risk-");
                case "sizing" -> templateCode.startsWith("execution-");
                case "exit" -> templateCode.startsWith("exit-");
                default -> false;
            };
            if (!valid) {
                throw new BusinessException(
                        StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                        "invalid template for section: " + section + " -> " + rule.getTemplateCode()
                );
            }

            if (rule.isEnabled()) {
                if ("sizing".equals(section) && "execution-risk-per-trade".equals(templateCode)) {
                    riskPerTradeEnabled = true;
                }
                if ("exit".equals(section) && "exit-atr-stop".equals(templateCode)) {
                    atrStopEnabled = true;
                }
            }

            for (StrategyRuleParam param : rule.getParams()) {
                if (param.getParamOrder() <= 0
                        || !hasText(param.getKey())
                        || !hasText(param.getType())
                        || !hasText(param.getValue())) {
                    throw new BusinessException(
                            StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                            "invalid rule param for template: " + rule.getTemplateCode()
                    );
                }
            }
        }

        if (riskPerTradeEnabled && !atrStopEnabled) {
            throw new BusinessException(
                    StrategyErrorCode.INVALID_RULE_CONFIGURATION,
                    "execution-risk-per-trade requires exit-atr-stop"
            );
        }
    }

    private String normalizeText(String value) {
        return value == null ? "" : value.trim();
    }

    private boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private User resolveOrCreateUser(Long userId) {
        if (userId != null) {
            var byId = userRepository.findById(userId);
            if (byId.isPresent()) {
                return byId.get();
            }
        }

        return userRepository.findByProviderAndSocialId(DEFAULT_PROVIDER, DEFAULT_SOCIAL_ID)
                .orElseGet(this::createDefaultUser);
    }

    private User createDefaultUser() {
        return userRepository.save(User.builder()
                .provider(DEFAULT_PROVIDER)
                .socialId(DEFAULT_SOCIAL_ID)
                .build());
    }
}
