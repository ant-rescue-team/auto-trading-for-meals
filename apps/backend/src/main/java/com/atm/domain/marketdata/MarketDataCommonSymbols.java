package com.atm.domain.marketdata;

import java.util.Map;
import java.util.Optional;

public final class MarketDataCommonSymbols {

    public static final long KOSPI_SYMBOL_ID = 9_000_001L;
    public static final long KOSDAQ_SYMBOL_ID = 9_000_002L;
    public static final long KOSPI200_SYMBOL_ID = 9_000_003L;

    private static final Map<Long, String> INDEX_CODE_BY_SYMBOL_ID = Map.of(
            KOSPI_SYMBOL_ID, "0001",
            KOSDAQ_SYMBOL_ID, "1001",
            KOSPI200_SYMBOL_ID, "2001"
    );

    private MarketDataCommonSymbols() {
    }

    public static Optional<String> resolveIndexCode(Long symbolId) {
        if (symbolId == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(INDEX_CODE_BY_SYMBOL_ID.get(symbolId));
    }
}
