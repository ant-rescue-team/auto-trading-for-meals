package com.atm.domain.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class SignupRequest {

    @NotBlank(message = "tempId(임시 발급 ID)는 필수입니다.")
    private String tempId;

    @NotBlank(message = "닉네임은 필수입니다.")
    private String nickname;
}
