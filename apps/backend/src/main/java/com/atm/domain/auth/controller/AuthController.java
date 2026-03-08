package com.atm.domain.auth.controller;

import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.domain.auth.jwt.JwtTokenProvider;
import com.atm.domain.auth.service.RefreshTokenService;
import com.atm.global.dto.ApiResponse;
import com.atm.global.exception.BusinessException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;

    @PostMapping("/refresh")
    public ApiResponse<Map<String, String>> refreshAccessToken(HttpServletRequest request) {

        // 브라우저가 보낸 쿠키들 중에서 refresh_token 찾기
        String refreshToken = null;
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("refresh_token".equals(cookie.getName())) {
                    refreshToken = cookie.getValue();
                    break;
                }
            }
        }

        // 토큰이 없거나, 유효하지 않거나, REFRESH 타입이 아니면 예외 발생
        if (refreshToken == null || !jwtTokenProvider.validateToken(refreshToken)
                || !jwtTokenProvider.isRefreshToken(refreshToken)) {
            throw new BusinessException(AuthErrorCode.INVALID_REFRESH_TOKEN);
        }

        // 토큰에서 유저 ID 추출
        Long userId = jwtTokenProvider.getUserIdFromToken(refreshToken);

        // Redis에 저장된 진짜 토큰과 프론트가 보낸 토큰이 똑같은지 비교
        String storedToken = refreshTokenService.get(userId);
        if (storedToken == null || !storedToken.equals(refreshToken)) {
            throw new BusinessException(AuthErrorCode.REFRESH_TOKEN_MISMATCH);
        }

        // access token 생성
        String newAccessToken = jwtTokenProvider.createAccessToken(userId);

        return ApiResponse.success(Map.of("accessToken", newAccessToken));
    }
}
