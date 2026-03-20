package com.atm.domain.community.entity;

import lombok.Getter;

@Getter
public enum PostCategory {
    STRATEGY("전략"),
    DISCUSSION("종목토론"),
    FREE("자유");

    private final String description;

    PostCategory(String description) {
        this.description = description;
    }
}
