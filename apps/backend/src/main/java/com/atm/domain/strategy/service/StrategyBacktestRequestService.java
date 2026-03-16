package com.atm.domain.strategy.service;

import com.atm.domain.strategy.dto.StrategyBacktestRequest;
import com.atm.domain.strategy.dto.StrategyBacktestRequestResponse;
import com.atm.domain.strategy.exception.StrategyErrorCode;
import com.atm.domain.strategy.repository.StrategyDraftRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StrategyBacktestRequestService {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";

    private final StrategyDraftRepository strategyDraftRepository;
    private final UserRepository userRepository;

    public StrategyBacktestRequestResponse createRequest(Long userId, StrategyBacktestRequest request) {
        User user = resolveOrCreateUser(userId);
        boolean exists = strategyDraftRepository.findByUserIdAndClientId(user.getId(), request.getStrategyClientId()).isPresent();
        if (!exists) {
            throw new BusinessException(StrategyErrorCode.STRATEGY_DRAFT_NOT_FOUND);
        }

        // TODO: 실제 백테스트 작업 큐 발행/실행 로직은 별도 팀에서 구현 예정
        return StrategyBacktestRequestResponse.builder()
                .requestId(UUID.randomUUID().toString())
                .strategyClientId(request.getStrategyClientId())
                .status("RECEIVED")
                .requestedAt(OffsetDateTime.now().toString())
                .build();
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
