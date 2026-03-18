package com.atm.domain.marketdata;

import java.util.Map;
import java.util.Optional;

public final class MarketDataCommonSymbols {

    public static final String KOSPI = "KOSPI";
    public static final String KOSDAQ = "KOSDAQ";
    public static final String KOSPI200 = "KOSPI200";

    private static final Map<String, String> INDEX_CODE_BY_NAME = Map.of(
            KOSPI, "0001",
            KOSDAQ, "1001",
            KOSPI200, "2001"
    );

    private MarketDataCommonSymbols() {
    }

    public static Optional<String> resolveIndexCode(String indexName) {
        if (indexName == null || indexName.isBlank()) {
            return Optional.empty();
        }
        return Optional.ofNullable(INDEX_CODE_BY_NAME.get(indexName));
    }

    public static boolean isCommonIndexName(String indexName) {
        return INDEX_CODE_BY_NAME.containsKey(indexName);
    }
}
