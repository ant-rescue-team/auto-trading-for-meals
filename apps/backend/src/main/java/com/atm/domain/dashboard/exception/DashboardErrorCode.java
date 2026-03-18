package com.atm.domain.dashboard.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum DashboardErrorCode implements ErrorCode {

    KIS_BALANCE_FETCH_FAILED(HttpStatus.BAD_GATEWAY, "DSH-001", "KIS API 잔고 조회에 실패했습니다."),
    INVALID_TRADING_MODE(HttpStatus.BAD_REQUEST, "DSH-002", "거래 모드는 PAPER 또는 LIVE만 가능합니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
