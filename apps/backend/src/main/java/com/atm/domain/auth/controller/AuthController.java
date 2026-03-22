package com.atm.domain.auth.controller;

import com.atm.domain.auth.dto.request.SignupRequest;
import com.atm.domain.auth.dto.response.TokenResponse;
import com.atm.domain.auth.service.AuthService;
import com.atm.global.dto.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/signup")
    public ApiResponse<TokenResponse> completeSignup(
            @Valid @RequestBody SignupRequest request,
            HttpServletResponse response) {
        String accessToken = authService.completeSignup(request, response);
        return ApiResponse.success(new TokenResponse(accessToken));
    }

    @PostMapping("/refresh")
    public ApiResponse<TokenResponse> refreshAccessToken(HttpServletRequest request, HttpServletResponse response) {
        String newAccessToken = authService.refreshAccessToken(request, response);
        return ApiResponse.success(new TokenResponse(newAccessToken));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(@AuthenticationPrincipal Long userId, HttpServletResponse response) {
        authService.logout(userId, response);
        return ApiResponse.success(null);
    }
}
