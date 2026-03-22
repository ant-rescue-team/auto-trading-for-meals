package com.atm.domain.trading.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum TradingErrorCode implements ErrorCode {

    SESSION_NOT_FOUND(HttpStatus.NOT_FOUND,       "TRD-001", "활성화된 자동매매 세션이 없습니다."),
    ALREADY_RUNNING(HttpStatus.CONFLICT,          "TRD-002", "이미 실행 중인 자동매매 세션이 있습니다."),
    NOT_RUNNING(HttpStatus.CONFLICT,              "TRD-003", "실행 중인 자동매매 세션이 없습니다."),
    INVALID_STOP_TYPE(HttpStatus.BAD_REQUEST,     "TRD-004", "중단 방식은 MARKET 또는 KEEP만 가능합니다."),
    INVALID_SESSION_STATUS(HttpStatus.CONFLICT,   "TRD-005", "현재 세션 상태에서 허용되지 않는 전환입니다."),
    ORDER_NOT_FOUND(HttpStatus.NOT_FOUND,         "TRD-006", "주문을 찾을 수 없습니다."),
    ORDER_RETRY_NOT_ALLOWED(HttpStatus.CONFLICT,  "TRD-007", "해당 주문은 재시도할 수 없습니다."),
    INVALID_TRADING_MODE(HttpStatus.BAD_REQUEST,  "TRD-008", "거래 모드는 PAPER 또는 LIVE만 가능합니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
