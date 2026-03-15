package com.atm.domain.symbol.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor(staticName = "of")
public class SymbolSectorMinorStatResponse {

    private String sectorMinor;
    private long count;
}
