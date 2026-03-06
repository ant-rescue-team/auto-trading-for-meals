package com.atm.domain.symbol.enums;

/**
 * 종목이 상장된 시장 구분
 * DDL: symbols.market CHECK 제약조건과 동일하게 유지
 */
public enum Market {
    KOSPI,
    KOSDAQ,
    NYSE,
    NASDAQ,
    AMEX,
    INDEX,
    ETF
}
