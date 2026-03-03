package com.atm.domain.example.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum ExampleErrorCode implements ErrorCode {
    EXAMPLE_NOT_FOUND(HttpStatus.NOT_FOUND, "example_001", "요청하신 Example을 찾을 수 없습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
