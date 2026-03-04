package com.atm.domain.watchlist.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum WatchlistErrorCode implements ErrorCode {
    WATCHLIST_NOT_FOUND(HttpStatus.NOT_FOUND, "watchlist_001", "관심 종목 리스트를 찾을 수 없습니다."),
    SYMBOL_NOT_FOUND(HttpStatus.NOT_FOUND, "watchlist_002", "해당 종목을 찾을 수 없습니다."),
    ALREADY_IN_WATCHLIST(HttpStatus.CONFLICT, "watchlist_003", "이미 관심 종목에 등록된 종목입니다."),
    WATCHLIST_ITEM_NOT_FOUND(HttpStatus.NOT_FOUND, "watchlist_004", "관심 종목에 해당 종목이 존재하지 않습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
