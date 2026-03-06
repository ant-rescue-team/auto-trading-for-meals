package com.atm.integration.kis.dto.response;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class KisMinutePriceResponse {
    private String rt_cd;
    private String msg_cd;
    private String msg1;
    private List<KisMinutePriceItem> output2 = new ArrayList<>();
}