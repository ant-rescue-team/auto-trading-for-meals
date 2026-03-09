package com.atm.domain.auth.dto;

import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.global.exception.BusinessException;
import java.util.Map;

public class OAuth2UserInfoFactory {
    public static OAuth2UserInfo getOAuth2UserInfo(String provider, Map<String, Object> attributes) {
        if (provider.equalsIgnoreCase("kakao")) {
            return new KakaoUserInfo(attributes);
        } else if (provider.equalsIgnoreCase("naver")) {
            return new NaverUserInfo(attributes);
        } else if (provider.equalsIgnoreCase("google")) {
            return new GoogleUserInfo(attributes);
        } else {
            throw new BusinessException(AuthErrorCode.INVALID_PROVIDER);
        }
    }
}
