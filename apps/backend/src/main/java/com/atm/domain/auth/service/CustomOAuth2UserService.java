package com.atm.domain.auth.service;

import com.atm.domain.auth.dto.OAuth2UserInfo;
import com.atm.domain.auth.dto.OAuth2UserInfoFactory;
import com.atm.domain.auth.entity.PendingUser;
import com.atm.domain.auth.repository.PendingUserRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

        private final UserService userService;
        private final PendingUserRepository pendingUserRepository;

        @Override
        @Transactional
        public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
                OAuth2User oAuth2User = super.loadUser(userRequest);

                String registrationId = userRequest.getClientRegistration().getRegistrationId();
                OAuth2UserInfo userInfo = OAuth2UserInfoFactory.getOAuth2UserInfo(registrationId,
                                oAuth2User.getAttributes());

                Map<String, Object> customAttributes = new HashMap<>(oAuth2User.getAttributes());

                User user = userService.findByProviderAndSocialId(registrationId.toUpperCase(),
                                userInfo.getProviderId());
                if (user != null) {
                        log.info("Existing User Login: provider={}, socialId={}", user.getProvider(),
                                        user.getSocialId());
                        customAttributes.put("userId", user.getId());
                } else {
                        String tempId = java.util.UUID.randomUUID().toString();
                        log.info("New User Pending: provider={}, socialId={}, tempId={}", registrationId.toUpperCase(),
                                        userInfo.getProviderId(), tempId);

                        PendingUser pendingUser = PendingUser.builder()
                                        .tempId(tempId)
                                        .socialId(userInfo.getProviderId())
                                        .provider(registrationId.toUpperCase())
                                        .build();
                        pendingUserRepository.save(pendingUser);

                        customAttributes.put("tempId", tempId);
                }

                String userNameAttributeName = userRequest.getClientRegistration()
                                .getProviderDetails().getUserInfoEndpoint().getUserNameAttributeName();

                return new DefaultOAuth2User(
                                Collections.singleton(() -> "ROLE_USER"),
                                customAttributes,
                                userNameAttributeName);
        }
}
