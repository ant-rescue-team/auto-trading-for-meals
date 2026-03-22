package com.atm.domain.auth.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum AuthErrorCode implements ErrorCode {

    INVALID_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED, "A001", "유효하지 않거나 만료된 Refresh Token입니다."),
    REFRESH_TOKEN_MISMATCH(HttpStatus.UNAUTHORIZED, "A002", "Refresh Token이 일치하지 않습니다."),
    INVALID_PROVIDER(HttpStatus.BAD_REQUEST, "A003", "지원하지 않는 소셜 로그인 제공자입니다."),
    AUTHENTICATION_REQUIRED(HttpStatus.UNAUTHORIZED, "A004", "로그인이 필요합니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
