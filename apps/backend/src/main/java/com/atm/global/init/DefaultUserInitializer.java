package com.atm.global.init;

import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.watchlist.entity.Watchlist;
import com.atm.domain.watchlist.repository.WatchlistRepository;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Getter
@Component
@RequiredArgsConstructor
public class DefaultUserInitializer implements ApplicationRunner {

    private static final String DEFAULT_PROVIDER = "GOOGLE";
    private static final String DEFAULT_SOCIAL_ID = "dev-default-user";
    private static final String DEFAULT_WATCHLIST_NAME = "Default Watchlist";

    private final UserRepository userRepository;
    private final WatchlistRepository watchlistRepository;

    private volatile Long defaultUserId;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        User defaultUser = userRepository.findByProviderAndSocialId(DEFAULT_PROVIDER, DEFAULT_SOCIAL_ID)
                .orElseGet(() -> userRepository.save(User.builder()
                        .provider(DEFAULT_PROVIDER)
                        .socialId(DEFAULT_SOCIAL_ID)
                        .build()));

        watchlistRepository.findByUserId(defaultUser.getId())
                .orElseGet(() -> watchlistRepository.save(Watchlist.builder()
                        .user(defaultUser)
                        .name(DEFAULT_WATCHLIST_NAME)
                        .build()));

        defaultUserId = defaultUser.getId();
        log.info("[DefaultUserInit] default user id={} initialized", defaultUserId);
    }
}
