package com.atm.domain.symbol.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.List;

@Getter
@AllArgsConstructor(staticName = "of")
public class SymbolSectorHierarchyResponse {

    private String sectorMajor;
    private long count;
    private List<SymbolSectorMinorStatResponse> minors;
}
