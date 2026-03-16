package com.atm.domain.auth.dto.response;

/**
 * 인증 성공 시 액세스 토큰을 담아 반환하는 응답 DTO
 */
public record TokenResponse(String accessToken) {
}
