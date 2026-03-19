package com.atm.domain.strategy.service;

import com.atm.domain.strategy.entity.StrategyBacktest;
import com.atm.domain.strategy.entity.StrategyDraft;
import com.atm.domain.strategy.dto.request.StrategyBacktestRequest;
import com.atm.domain.strategy.dto.request.StrategyBacktestRunRequest;
import com.atm.domain.strategy.dto.response.StrategyBacktestRequestResponse;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyBacktestRepository;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.global.exception.BusinessException;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class StrategyBacktestRequestService {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";
    private static final Duration BACKTEST_LOCK_TTL = Duration.ofMinutes(5);

    private final StrategyBacktestRepository strategyBacktestRepository;
    private final StrategyDraftRepository strategyDraftRepository;
    private final StrategyBacktestSimulationService strategyBacktestSimulationService;
    private final UserRepository userRepository;
    private final StringRedisTemplate stringRedisTemplate;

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
                .build();

        String lockKey = buildBacktestLockKey(runRequest);
        Boolean locked = stringRedisTemplate.opsForValue().setIfAbsent(lockKey, "running", BACKTEST_LOCK_TTL);
        if (!Boolean.TRUE.equals(locked)) {
            log.warn("[StrategyBacktest] duplicated request blocked strategyId={} startDate={} cycle={} maxHoldings={}",
                    runRequest.getStrategyId(),
                    runRequest.getStartDate(),
                    runRequest.getRebalanceCycle(),
                    runRequest.getMaxHoldings());
            throw new BusinessException(StrategyErrorCode.BACKTEST_ALREADY_RUNNING);
        }

        try {
            StrategyDraft draft = strategyDraftRepository.findByUserIdAndId(user.getId(), runRequest.getStrategyId())
                    .orElseThrow(() -> new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND));

            String publicId = UUID.randomUUID().toString();
            OffsetDateTime requestedAt = OffsetDateTime.now();
            LocalDate computedEndDate = runRequest.getStartDate().plusYears(1);
            LocalDate today = LocalDate.now();
            if (computedEndDate.isAfter(today)) {
                computedEndDate = today;
            }

            StrategyBacktest backtest = strategyBacktestRepository.save(StrategyBacktest.builder()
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
                    .strategySnapshotJson(buildStrategySnapshotJson(draft, runRequest, computedEndDate))
                    .build());

            strategyBacktestSimulationService.simulateOneYear(backtest);

            OffsetDateTime finishedAt = backtest.getFinishedAt();
            Long elapsedMs = finishedAt != null
                    ? Duration.between(requestedAt, finishedAt).toMillis()
                    : null;

            log.info("[StrategyBacktest] request accepted userId={} strategyId={} feeRate={} slippageRate={}",
                    user.getId(),
                    runRequest.getStrategyId(),
                    runRequest.getFeeRate(),
                    runRequest.getSlippageRate());

            return StrategyBacktestRequestResponse.builder()
                    .requestId(backtest.getPublicId())
                    .strategyId(runRequest.getStrategyId())
                    .status(backtest.getStatus())
                    .requestedAt(requestedAt.toString())
                    .startedAt(requestedAt.toString())
                    .finishedAt(finishedAt != null ? finishedAt.toString() : null)
                    .elapsedMs(elapsedMs)
                    .build();
        } finally {
            stringRedisTemplate.delete(lockKey);
        }
    }

    private String buildBacktestLockKey(StrategyBacktestRunRequest request) {
        return "strategy:backtest:lock:%d:%s:%d:%s:%d".formatted(
                request.getStrategyId(),
                request.getStartDate(),
                request.getCapital(),
                request.getRebalanceCycle().name(),
                request.getMaxHoldings()
        );
    }

    private String buildStrategySnapshotJson(
            StrategyDraft draft,
            StrategyBacktestRunRequest runRequest,
            LocalDate endDate
    ) {
        return """
                {"strategyId":%d,"strategyName":"%s","startDate":"%s","endDate":"%s","capital":%d,"rebalanceCycle":"%s","maxHoldings":%d}
                """.formatted(
                draft.getId(),
                escapeJson(draft.getName()),
                runRequest.getStartDate(),
                endDate,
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
