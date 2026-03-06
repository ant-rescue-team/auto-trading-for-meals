package com.atm.domain.auth.service;

import com.atm.domain.auth.dto.KakaoUserInfo;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.watchlist.entity.Watchlist;
import com.atm.domain.watchlist.repository.WatchlistRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;
    private final WatchlistRepository watchlistRepository;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);

        KakaoUserInfo userInfo = new KakaoUserInfo(oAuth2User.getAttributes());
        String provider = userInfo.getProvider().toUpperCase();
        String socialId = userInfo.getProviderId();

        User user = userRepository.findByProviderAndSocialId(provider, socialId)
                .orElseGet(() -> {

                    User newUser = userRepository.save(
                            User.builder()
                                    .socialId(socialId)
                                    .provider(provider)
                                    .build()
                    );

                    Watchlist defaultWatchlist = Watchlist.builder()
                            .user(newUser)
                            .name("기본 관심종목")
                            .build();

                    watchlistRepository.save(defaultWatchlist);

                    return newUser;
                });
        Map<String, Object> customAttributes = new HashMap<>(oAuth2User.getAttributes());
        customAttributes.put("userId", user.getId());


        return new DefaultOAuth2User(
                Collections.singleton(() -> "ROLE_USER"),
                customAttributes,
                "id"
        );
    }
}