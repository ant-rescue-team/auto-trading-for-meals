package com.atm.domain.marketdata.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum CandleTimeframe {
    D("D"),
    W("W"),
    M("M"), // Month
    MIN("MIN"); // Minute

    private final String value;

    public static CandleTimeframe fromValue(String value) {
        for (CandleTimeframe tf : values()) {
            if (tf.value.equals(value)) {
                return tf;
            }
        }
        throw new IllegalArgumentException("Unknown timeframe: " + value);
    }
}
