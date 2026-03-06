package com.atm.domain.auth.dto;

import java.util.Map;

public class KakaoUserInfo {
    private final Map<String, Object> attributes;

    public KakaoUserInfo(Map<String, Object> attributes) {
        this.attributes = attributes;
    }

    public String getProvider() {
        return "kakao";
    }

    public String getProviderId() {
        return attributes.get("id").toString();
    }
}