package com.atm.domain.auth.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import org.springframework.data.annotation.Id;
import org.springframework.data.redis.core.RedisHash;

@Getter
@Builder
@AllArgsConstructor
@RedisHash(value = "pending_user", timeToLive = 1800) // 30분 TTL
public class PendingUser {

    @Id
    private String tempId;

    private String socialId;
    private String provider;
}
