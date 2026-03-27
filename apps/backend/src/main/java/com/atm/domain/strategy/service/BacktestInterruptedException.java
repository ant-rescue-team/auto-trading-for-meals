package com.atm.domain.strategy.service;

public class BacktestInterruptedException extends RuntimeException {

    public BacktestInterruptedException(String message) {
        super(message);
    }
}
