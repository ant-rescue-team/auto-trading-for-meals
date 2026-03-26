package com.atm.domain.user.controller;

import com.atm.domain.user.dto.request.NicknameUpdateRequest;
import com.atm.domain.user.dto.response.UserProfileResponse;
import com.atm.domain.user.service.UserService;
import com.atm.global.dto.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // 내 프로필 조회 API
    @GetMapping("/me")
    public ApiResponse<UserProfileResponse> getMyProfile(@AuthenticationPrincipal Long userId) {
        return ApiResponse.success(userService.getMyProfile(userId));
    }

    // 닉네임 중복 확인 API
    @GetMapping("/check-nickname")
    public ApiResponse<Boolean> checkNickname(@RequestParam String nickname) {
        boolean isDuplicate = userService.isNicknameDuplicate(nickname);
        return ApiResponse.success(isDuplicate);
    }

    // 닉네임 변경 API
    @PatchMapping("/nickname")
    public ApiResponse<Void> updateNickname(
            @AuthenticationPrincipal Long userId,
            @RequestBody NicknameUpdateRequest request) {

        userService.updateNickname(userId, request.nickname());
        return ApiResponse.success(null);
    }

    // 전략/백테스트 첫 진입 튜토리얼 확인 완료 처리 API
    @PatchMapping("/first-start/complete")
    public ApiResponse<Void> completeFirstStart(@AuthenticationPrincipal Long userId) {
        userService.completeFirstStart(userId);
        return ApiResponse.success(null);
    }
}
