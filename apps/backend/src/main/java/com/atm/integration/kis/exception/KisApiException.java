package com.atm.integration.kis.exception;

public class KisApiException extends RuntimeException {

    private final String msgCd;

    public KisApiException(String msgCd, String message) {
        super(message);
        this.msgCd = msgCd;
    }

    public String getMsgCd() {
        return msgCd;
    }
}
