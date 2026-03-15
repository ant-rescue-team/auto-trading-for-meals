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
    private String sectorMajor;
    private String sectorMinor;

    @Builder
    public SymbolSearchResponse(Long id, String code, String name, String market,
            String type, String sector, String industry,
            String sectorMajor, String sectorMinor) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.market = market;
        this.type = type;
        this.sector = sector;
        this.industry = industry;
        this.sectorMajor = sectorMajor;
        this.sectorMinor = sectorMinor;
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
                .sectorMajor(symbol.getSectorMajor())
                .sectorMinor(symbol.getSectorMinor())
                .build();
    }
}
