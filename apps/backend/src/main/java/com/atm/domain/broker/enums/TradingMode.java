package com.atm.domain.broker.enums;

import com.atm.domain.broker.exception.BrokerErrorCode;
import com.atm.global.exception.BusinessException;

public enum TradingMode {
    PAPER,
    LIVE;

    public static TradingMode from(String value) {
        if (value == null || value.isBlank()) {
            throw new BusinessException(BrokerErrorCode.INVALID_TRADING_MODE);
        }
        try {
            return TradingMode.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(BrokerErrorCode.INVALID_TRADING_MODE);
        }
    }
}
