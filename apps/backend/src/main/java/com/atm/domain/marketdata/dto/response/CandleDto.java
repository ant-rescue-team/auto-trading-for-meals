package com.atm.domain.marketdata.dto.response;

import com.atm.domain.marketdata.entity.Candle;
import com.atm.domain.marketdata.entity.CandleTimeframe;
import lombok.Builder;
import lombok.Data;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@Data
@Builder
public class CandleDto {
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter DATE_TIME_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private String time;
    private double open;
    private double high;
    private double low;
    private double close;
    private long volume;

    public static CandleDto fromEntity(Candle candle) {
        String formattedTime = candle.getTs()
                .atZone(KST)
                .format(candle.getTimeframe() == CandleTimeframe.MIN ? DATE_TIME_FMT : DATE_FMT);

        return CandleDto.builder()
                .time(formattedTime)
                .open(candle.getOpen().doubleValue())
                .high(candle.getHigh().doubleValue())
                .low(candle.getLow().doubleValue())
                .close(candle.getClose().doubleValue())
                .volume(candle.getVolume().longValue())
                .build();
    }
}
