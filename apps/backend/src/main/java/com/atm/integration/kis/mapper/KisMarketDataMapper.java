package com.atm.integration.kis.mapper;

import com.atm.domain.marketdata.dto.response.RealtimePriceDto;
import com.atm.integration.kis.dto.response.KisCurrentPriceResponse;
import com.atm.integration.kis.dto.response.KisIndexPriceResponse;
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
                .marketCap(response.getOutput().getHtsAvls())
                .per(response.getOutput().getPer())
                .pbr(response.getOutput().getPbr())
                .eps(response.getOutput().getEps())
                .foreignOwnershipPct(response.getOutput().getHtsFrgnEhrt())
                .build();
    }

    public RealtimePriceDto toRealtimeIndexPriceDto(String symbol, KisIndexPriceResponse response) {
        if (response == null || response.getOutput1() == null) {
            return RealtimePriceDto.builder().symbol(symbol).build();
        }

        return RealtimePriceDto.builder()
                .symbol(symbol)
                .currentPrice(response.getOutput1().getBstpNmixPrpr())
                .changeRate(response.getOutput1().getBstpNmixPrdyCtrt())
                .changeAmount(response.getOutput1().getBstpNmixPrdyVrss())
                .changeSign(response.getOutput1().getPrdyVrssSign())
                .accumulatedVolume(response.getOutput1().getAcmlVol())
                .accumulatedTradeValue(response.getOutput1().getAcmlTrPbmn())
                .build();
    }
}
