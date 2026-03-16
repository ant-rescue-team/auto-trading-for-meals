package com.atm.domain.strategy.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum StrategyErrorCode implements ErrorCode {
    INVALID_WORKSPACE_PAYLOAD(HttpStatus.BAD_REQUEST, "strategy_001", "전략 워크스페이스 형식이 올바르지 않습니다."),
    STRATEGY_DRAFT_NOT_FOUND(HttpStatus.NOT_FOUND, "strategy_002", "요청한 전략을 찾을 수 없습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
