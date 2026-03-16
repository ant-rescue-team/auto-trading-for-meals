package com.atm.domain.auth.service;

import com.atm.domain.auth.dto.OAuth2UserInfo;
import com.atm.domain.auth.dto.OAuth2UserInfoFactory;
import com.atm.domain.auth.entity.PendingUser;
import com.atm.domain.auth.repository.PendingUserRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomOidcUserService extends OidcUserService {

    private final UserService userService;
    private final PendingUserRepository pendingUserRepository;

    @Override
    @Transactional
    public OidcUser loadUser(OidcUserRequest userRequest) throws OAuth2AuthenticationException {
        OidcUser oidcUser = super.loadUser(userRequest);

        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        log.info("OIDC Login Success: provider={}", registrationId);

        OAuth2UserInfo userInfo = OAuth2UserInfoFactory.getOAuth2UserInfo(registrationId,
                oidcUser.getAttributes());

        Map<String, Object> customAttributes = new HashMap<>(oidcUser.getAttributes());

        User user = userService.findByProviderAndSocialId(registrationId.toUpperCase(), userInfo.getProviderId());

        if (user != null) {
            log.info("Existing OIDC User: id={}, provider={}, socialId={}", user.getId(), user.getProvider(),
                    user.getSocialId());
            customAttributes.put("userId", user.getId());
        } else {
            String tempId = java.util.UUID.randomUUID().toString();
            log.info("New OIDC User Pending: provider={}, socialId={}, tempId={}", registrationId.toUpperCase(),
                    userInfo.getProviderId(), tempId);

            PendingUser pendingUser = PendingUser.builder()
                    .tempId(tempId)
                    .socialId(userInfo.getProviderId())
                    .provider(registrationId.toUpperCase())
                    .build();
            pendingUserRepository.save(pendingUser);

            customAttributes.put("tempId", tempId);
        }

        return new DefaultOidcUser(
                oidcUser.getAuthorities(),
                oidcUser.getIdToken(),
                oidcUser.getUserInfo(),
                userRequest.getClientRegistration().getProviderDetails().getUserInfoEndpoint()
                        .getUserNameAttributeName()) {
            @Override
            public Map<String, Object> getAttributes() {
                return customAttributes;
            }

            @Override
            @SuppressWarnings("unchecked")
            public <A> A getAttribute(String name) {
                return (A) customAttributes.get(name);
            }
        };
    }
}
