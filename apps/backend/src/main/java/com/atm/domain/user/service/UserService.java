package com.atm.domain.user.service;

import com.atm.domain.user.dto.response.UserProfileResponse;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.exception.UserErrorCode;
import com.atm.domain.user.repository.UserRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {
    private final UserRepository userRepository;

    public UserProfileResponse getMyProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));
        return new UserProfileResponse(user.getId(), user.getNickname(), user.getProvider(), user.getLastViewedSymbolId());
    }

    public boolean isNicknameDuplicate(String nickname) {
        return userRepository.existsByNickname(nickname);
    }

    @Transactional
    public void updateNickname(Long userId, String nickname) {
        if (isNicknameDuplicate(nickname)) {
            throw new BusinessException(UserErrorCode.DUPLICATE_NICKNAME);

        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));

        user.updateNickname(nickname);

    }

    @Transactional
    public void updateLastViewedSymbol(Long userId, Long symbolId) {
        if (userId == null || symbolId == null || symbolId <= 0) {
            return;
        }

        userRepository.findById(userId)
                .ifPresent(user -> user.updateLastViewedSymbolId(symbolId));
    }
}
