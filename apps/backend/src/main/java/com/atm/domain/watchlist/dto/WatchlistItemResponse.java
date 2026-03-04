package com.atm.domain.watchlist.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class WatchlistItemResponse {

    private Long id; // watchlist_item id
    private Long symbolId;
    private String symbolCode; // 종목코드 (예: 005930)
    private String symbolName; // 종목명 (예: 삼성전자)
    private String market; // 시장 (예: KOSPI)
    private LocalDateTime addedAt;
}
