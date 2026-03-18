package com.atm.domain.marketdata.entity;

import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;

@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class IndexCandleId implements Serializable {
    private String indexName;
    private Instant ts;
}
