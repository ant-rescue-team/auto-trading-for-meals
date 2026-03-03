package com.atm.domain.example.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum ExampleStatus {
    ACTIVE("활성화"),
    INACTIVE("비활성화"),
    PENDING("대기중");

    private final String description;
}
