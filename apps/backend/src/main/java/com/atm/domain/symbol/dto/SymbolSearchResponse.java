package com.atm.domain.symbol.dto;

import com.atm.domain.symbol.entity.Symbol;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class SymbolSearchResponse {

    private Long id;
    private String code;
    private String name;
    private String market;
    private String type;
    private String sector;
    private String industry;
    private String industryCode;
    private String sectorMajor;
    private String sectorMinor;
    private boolean isKospi200;
    private boolean isKrx300;

    @Builder
    public SymbolSearchResponse(Long id, String code, String name, String market,
            String type, String sector, String industry,
            String industryCode,
            String sectorMajor, String sectorMinor,
            boolean isKospi200, boolean isKrx300) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.market = market;
        this.type = type;
        this.sector = sector;
        this.industry = industry;
        this.industryCode = industryCode;
        this.sectorMajor = sectorMajor;
        this.sectorMinor = sectorMinor;
        this.isKospi200 = isKospi200;
        this.isKrx300 = isKrx300;
    }

    public static SymbolSearchResponse from(Symbol symbol) {
        return SymbolSearchResponse.builder()
                .id(symbol.getId())
                .code(symbol.getCode())
                .name(symbol.getName())
                .market(symbol.getMarket() != null ? symbol.getMarket().name() : null)
                .type(symbol.getType())
                .sector(symbol.getSector())
                .industry(symbol.getIndustry())
                .industryCode(symbol.getIndustryCode())
                .sectorMajor(symbol.getSectorMajor())
                .sectorMinor(symbol.getSectorMinor())
                .isKospi200(symbol.isKospi200())
                .isKrx300(symbol.isKrx300())
                .build();
    }
}
