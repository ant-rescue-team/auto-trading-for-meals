package com.atm.domain.symbol.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum SymbolErrorCode implements ErrorCode {
    INVALID_SEARCH_QUERY(HttpStatus.BAD_REQUEST, "symbol_001", "검색어를 입력해주세요."),
    INVALID_MARKET_TYPE(HttpStatus.BAD_REQUEST, "symbol_002",
            "유효하지 않은 시장/유니버스 구분입니다. (KOSPI, KOSDAQ, KOSPI200, KRX300, NYSE, NASDAQ, AMEX, INDEX, ETF)"),
    SYMBOL_NOT_FOUND(HttpStatus.NOT_FOUND, "symbol_003", "요청하신 종목을 찾을 수 없습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
