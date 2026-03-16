package com.atm.domain.auth.handler;

import com.atm.domain.auth.jwt.JwtTokenProvider;
import com.atm.domain.auth.service.RefreshTokenService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;

@Slf4j
@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;

    @org.springframework.beans.factory.annotation.Value("${app.oauth2.authorized-redirect-uri}")
    private String redirectUri;

    @org.springframework.beans.factory.annotation.Value("${app.oauth2.signup-redirect-uri}")
    private String signupRedirectUri;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
            Authentication authentication) throws IOException {

        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();

        Object tempIdObj = oAuth2User.getAttribute("tempId");
        if (tempIdObj != null) {
            String tempId = (String) tempIdObj;
            log.info("OAuth2 Login Pending (New User): tempId={}", tempId);

            String targetUrl = UriComponentsBuilder.fromUriString(signupRedirectUri)
                    .queryParam("tempId", tempId)
                    .build().toUriString();
            getRedirectStrategy().sendRedirect(request, response, targetUrl);
            return;
        }

        Object userIdObj = oAuth2User.getAttribute("userId");
        if (userIdObj == null) {
            log.error("OAuth2 Login failed: neither userId nor tempId found in attributes");
            response.sendRedirect("http://localhost:3000/login?error=auth_failed");
            return;
        }

        Long userId = (Long) userIdObj;
        log.info("OAuth2 Login Success: userId={}", userId);

        String accessToken = jwtTokenProvider.createAccessToken(userId);
        String refreshToken = jwtTokenProvider.createRefreshToken(userId);

        long expiration = jwtTokenProvider.getRefreshTokenExpiration();

        refreshTokenService.save(userId, refreshToken, expiration);

        // 리프레시 토큰 브라우저 쿠키에 담기
        Cookie refreshCookie = new Cookie("refresh_token", refreshToken);
        refreshCookie.setHttpOnly(true);
        refreshCookie.setPath("/");
        refreshCookie.setMaxAge((int) (expiration / 1000));
        refreshCookie.setAttribute("SameSite", "Lax"); // SameSite=Lax 속성 추가 (인증 유실 방지)
        // refreshCookie.setSecure(true);
        response.addCookie(refreshCookie);

        String targetUrl = UriComponentsBuilder.fromUriString(redirectUri)
                .queryParam("accessToken", accessToken)
                .build().toUriString();

        getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }
}