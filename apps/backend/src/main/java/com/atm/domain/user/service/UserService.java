package com.atm.domain.user.service;

import com.atm.domain.user.dto.response.UserProfileResponse;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.exception.UserErrorCode;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.watchlist.entity.Watchlist;
import com.atm.domain.watchlist.repository.WatchlistRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {
    private final UserRepository userRepository;
    private final WatchlistRepository watchlistRepository;

    public UserProfileResponse getMyProfile(Long userId) {
        requireAuthenticated(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));
        return new UserProfileResponse(user.getId(), user.getNickname(), user.getProvider(),
                user.getLastViewedSymbolId(), user.isFirstStart());
    }

    public boolean isNicknameDuplicate(String nickname) {
        return userRepository.existsByNickname(nickname);
    }

    @Transactional
    public void updateNickname(Long userId, String nickname) {
        requireAuthenticated(userId);
        if (isNicknameDuplicate(nickname)) {
            throw new BusinessException(UserErrorCode.DUPLICATE_NICKNAME);
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));

        user.updateNickname(nickname);
    }

    public User findByProviderAndSocialId(String provider, String socialId) {
        return userRepository.findByProviderAndSocialId(provider, socialId).orElse(null);
    }

    @Transactional
    public User createNewUser(String provider, String socialId, String nickname) {
        if (socialId == null) {
            log.error("Social ID not found from provider: {}", provider);
            throw new OAuth2AuthenticationException("Social ID not found from " + provider);
        }

        log.info("Creating new user for provider: {}, socialId: {}", provider, socialId);
        User newUser = userRepository.saveAndFlush(
                User.builder()
                        .socialId(socialId)
                        .provider(provider)
                        .nickname(nickname)
                        .build());

        createDefaultWatchlist(newUser);
        return newUser;
    }

    private void createDefaultWatchlist(User user) {
        Watchlist defaultWatchlist = Watchlist.builder()
                .user(user)
                .name("기본 관심종목")
                .build();
        watchlistRepository.save(defaultWatchlist);
    }

    @Transactional
    public void updateLastViewedSymbol(Long userId, Long symbolId) {
        if (userId == null || symbolId == null || symbolId <= 0) {
            return;
        }

        userRepository.findById(userId)
                .ifPresent(user -> user.updateLastViewedSymbolId(symbolId));
    }

    @Transactional
    public void completeFirstStart(Long userId) {
        requireAuthenticated(userId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(UserErrorCode.USER_NOT_FOUND));
        user.completeFirstStart();
    }

    private void requireAuthenticated(Long userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
    }
}
