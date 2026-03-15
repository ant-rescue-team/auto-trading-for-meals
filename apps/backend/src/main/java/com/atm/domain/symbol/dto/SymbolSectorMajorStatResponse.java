package com.atm.domain.symbol.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor(staticName = "of")
public class SymbolSectorMajorStatResponse {

    private String sectorMajor;
    private long count;
}
