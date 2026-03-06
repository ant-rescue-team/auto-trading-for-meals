package com.atm.integration.kis.support;

import com.atm.integration.kis.exception.KisApiException;
import org.springframework.stereotype.Component;

@Component
public class KisErrorDecoder {

    public KisApiException decode(String msgCd, String msg1) {
        return new KisApiException(msgCd, msg1);
    }
}
