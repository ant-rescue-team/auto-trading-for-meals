package com.atm.domain.broker.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum BrokerErrorCode implements ErrorCode {

    KIS_API_VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "BRK-001", "KIS API 키 인증에 실패했습니다. App Key와 Secret을 확인해주세요."),
    BROKER_KEY_NOT_FOUND(HttpStatus.NOT_FOUND, "BRK-002", "등록된 증권사 API 키가 없습니다."),
    INVALID_TRADING_MODE(HttpStatus.BAD_REQUEST, "BRK-003", "거래 모드는 PAPER 또는 LIVE만 가능합니다."),
    KIS_TOKEN_ISSUE_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "BRK-004", "KIS 접근토큰 발급은 분당 1회만 가능합니다. 잠시 후 다시 시도해주세요."),
    KIS_ACCOUNT_VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "BRK-005", "계좌 검증에 실패했습니다. 계좌번호/상품코드/거래모드(PAPER/LIVE)를 확인해주세요.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
