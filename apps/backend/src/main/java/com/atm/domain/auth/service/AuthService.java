package com.atm.domain.auth.service;

import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.domain.auth.jwt.JwtTokenProvider;
import com.atm.global.exception.BusinessException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;

    // 쿠키에서 Refresh Token을 꺼내 검증 후 새 Access Token 반환
    public String refreshAccessToken(HttpServletRequest request) {
        String refreshToken = extractRefreshTokenFromCookie(request);

        // 토큰이 없거나, 유효하지 않거나, REFRESH 타입이 아니면 예외 발생
        if (refreshToken == null || !jwtTokenProvider.validateToken(refreshToken)
                || !jwtTokenProvider.isRefreshToken(refreshToken)) {
            throw new BusinessException(AuthErrorCode.INVALID_REFRESH_TOKEN);
        }

        Long userId = jwtTokenProvider.getUserIdFromToken(refreshToken);

        // Redis에 저장된 토큰과 비교
        String storedToken = refreshTokenService.get(userId);
        if (storedToken == null || !storedToken.equals(refreshToken)) {
            throw new BusinessException(AuthErrorCode.REFRESH_TOKEN_MISMATCH);
        }

        return jwtTokenProvider.createAccessToken(userId);
    }

    // Redis와 쿠키에서 Refresh Token 제거
    public void logout(Long userId, HttpServletResponse response) {
        refreshTokenService.delete(userId);

        Cookie cookie = new Cookie("refresh_token", null);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(0);
        response.addCookie(cookie);
    }

    private String extractRefreshTokenFromCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("refresh_token".equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }
}
