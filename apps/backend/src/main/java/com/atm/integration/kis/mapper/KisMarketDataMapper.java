package com.atm.integration.kis.mapper;

import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import com.atm.integration.kis.dto.response.KisCurrentPriceResponse;
import org.springframework.stereotype.Component;

@Component
public class KisMarketDataMapper {

    public RealtimePriceDto toRealtimePriceDto(String symbol, KisCurrentPriceResponse response) {
        if (response == null || response.getOutput() == null) {
            return RealtimePriceDto.builder().symbol(symbol).build();
        }

        return RealtimePriceDto.builder()
                .symbol(symbol)
                .currentPrice(response.getOutput().getStckPrpr())
                .changeRate(response.getOutput().getPrdyCtrt())
                .changeAmount(response.getOutput().getPrdyVrss())
                .changeSign(response.getOutput().getPrdyVrssSign())
                .accumulatedVolume(response.getOutput().getAcmlVol())
                .accumulatedTradeValue(response.getOutput().getAcmlTrPbmn())
                .build();
    }
}
