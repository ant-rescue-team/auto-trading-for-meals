package com.atm.domain.watchlist.dto;

import com.atm.domain.symbol.enums.Market;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class WatchlistItemResponse {

    private Long id;
    private Long symbolId;
    private String symbolCode;
    private String symbolName;
    private Market market;
    private String sector;
    private LocalDateTime addedAt;
}