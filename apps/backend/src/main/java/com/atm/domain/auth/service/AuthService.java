package com.atm.domain.auth.service;

import com.atm.domain.auth.dto.request.SignupRequest;
import com.atm.domain.auth.entity.PendingUser;
import com.atm.domain.auth.exception.AuthErrorCode;
import com.atm.domain.auth.jwt.JwtTokenProvider;
import com.atm.domain.auth.repository.PendingUserRepository;
import com.atm.domain.user.entity.User;
import com.atm.domain.user.exception.UserErrorCode;
import com.atm.domain.user.repository.UserRepository;
import com.atm.domain.user.service.UserService;
import com.atm.global.exception.BusinessException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;
    private final PendingUserRepository pendingUserRepository;
    private final UserService userService;
    private final UserRepository userRepository;

    @Transactional
    public String completeSignup(SignupRequest request, HttpServletResponse response) {
        // 1. Redis에서 데이터 조회 (아직 삭제하지 않음)
        PendingUser pendingUser = pendingUserRepository.findById(request.getTempId())
                .orElseThrow(() -> new BusinessException(AuthErrorCode.INVALID_REFRESH_TOKEN)); // 만료된 tempId 시 예외 처리

        // 2. 닉네임 중복 검사
        if (userService.isNicknameDuplicate(request.getNickname())) {
            throw new BusinessException(UserErrorCode.DUPLICATE_NICKNAME);
        }

        // 3. DB에 진짜 User 생성 (소셜 ID가 중복되면 Unique 제약 조건에 의해 튕김)
        User newUser = userService.createNewUser(
                pendingUser.getProvider(),
                pendingUser.getSocialId(),
                request.getNickname());

        // 4. DB 저장이 성공적으로 완료되었으므로 Redis에서 임시 데이터 삭제
        pendingUserRepository.deleteById(request.getTempId());

        // 5. 최종 JWT 토큰 발급
        return issueTokens(newUser.getId(), response);
    }

    private String issueTokens(Long userId, HttpServletResponse response) {
        String accessToken = jwtTokenProvider.createAccessToken(userId);
        String refreshToken = jwtTokenProvider.createRefreshToken(userId);

        long expiration = jwtTokenProvider.getRefreshTokenExpiration();
        refreshTokenService.save(userId, refreshToken, expiration);

        Cookie refreshCookie = new Cookie("refresh_token", refreshToken);
        refreshCookie.setHttpOnly(true);
        refreshCookie.setPath("/");
        refreshCookie.setMaxAge((int) (expiration / 1000));
        refreshCookie.setAttribute("SameSite", "Lax"); // SameSite=Lax 설정 추가
        response.addCookie(refreshCookie);

        return accessToken;
    }

    // 쿠키에서 Refresh Token을 꺼내 검증 후 새 Access Token 반환
    public String refreshAccessToken(HttpServletRequest request, HttpServletResponse response) {
        String refreshToken = extractRefreshTokenFromCookie(request);

        // 토큰이 없거나, 유효하지 않거나, REFRESH 타입이 아니면 예외 발생
        if (refreshToken == null || !jwtTokenProvider.validateToken(refreshToken)
                || !jwtTokenProvider.isRefreshToken(refreshToken)) {
            clearRefreshCookie(response);
            throw new BusinessException(AuthErrorCode.INVALID_REFRESH_TOKEN);
        }

        Long userId = jwtTokenProvider.getUserIdFromToken(refreshToken);

        // 토큰은 있지만 DB에 유저가 없으면 세션을 정리하고 재로그인 유도
        if (!userRepository.existsById(userId)) {
            refreshTokenService.delete(userId);
            clearRefreshCookie(response);
            throw new BusinessException(AuthErrorCode.AUTHENTICATION_REQUIRED);
        }

        // Redis에 저장된 토큰과 비교
        String storedToken = refreshTokenService.get(userId);
        if (storedToken == null || !storedToken.equals(refreshToken)) {
            clearRefreshCookie(response);
            throw new BusinessException(AuthErrorCode.REFRESH_TOKEN_MISMATCH);
        }

        return jwtTokenProvider.createAccessToken(userId);
    }

    // Redis와 쿠키에서 Refresh Token 제거
    public void logout(Long userId, HttpServletResponse response) {
        refreshTokenService.delete(userId);
        clearRefreshCookie(response);
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        Cookie cookie = new Cookie("refresh_token", null);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(0);
        cookie.setAttribute("SameSite", "Lax"); // SameSite=Lax 설정 추가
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
