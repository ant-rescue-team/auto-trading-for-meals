package com.atm.domain.strategy.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum StrategyErrorCode implements ErrorCode {
    INVALID_WORKSPACE_PAYLOAD(HttpStatus.BAD_REQUEST, "strategy_001", "전략 워크스페이스 형식이 올바르지 않습니다."),
    STRATEGY_DRAFT_NOT_FOUND(HttpStatus.NOT_FOUND, "strategy_002", "요청한 전략을 찾을 수 없습니다."),
    BACKTEST_NOT_FOUND(HttpStatus.NOT_FOUND, "strategy_003", "요청한 백테스트 결과를 찾을 수 없습니다."),
    BACKTEST_ALREADY_RUNNING(HttpStatus.CONFLICT, "strategy_004", "같은 전략의 백테스트가 이미 실행 중입니다."),
    INVALID_RULE_CONFIGURATION(HttpStatus.BAD_REQUEST, "strategy_005", "전략 필터 설정 값이 올바르지 않습니다."),
    STRATEGY_DRAFT_IN_USE(HttpStatus.CONFLICT, "strategy_006", "자동매매에서 사용 중인 전략은 수정할 수 없습니다."),
    BACKTEST_USER_ALREADY_RUNNING(HttpStatus.CONFLICT, "strategy_007", "이미 실행 중인 백테스트가 있습니다. 진행 중인 작업을 중단하거나 완료 후 다시 시도해 주세요.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
