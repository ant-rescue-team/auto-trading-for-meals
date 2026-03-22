package com.atm.domain.broker.entity;

import com.atm.domain.broker.enums.TradingMode;
import com.atm.global.crypto.EncryptedStringConverter;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;

@Entity
@Table(name = "user_broker_keys")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserBrokerKey extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 20)
    private String broker;

    @Enumerated(EnumType.STRING)
    @Column(name = "trading_mode", nullable = false, length = 10)
    private TradingMode tradingMode;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "app_key", nullable = false, columnDefinition = "TEXT")
    private String appKey;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "app_secret", nullable = false, columnDefinition = "TEXT")
    private String appSecret;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "account_no", nullable = false, columnDefinition = "TEXT")
    private String accountNo;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "access_token", columnDefinition = "TEXT")
    private String accessToken;

    @Column(name = "token_expires_at")
    private OffsetDateTime tokenExpiresAt;

    @Builder
    public UserBrokerKey(Long userId, String broker, TradingMode tradingMode,
                         String appKey, String appSecret, String accountNo) {
        this.userId = userId;
        this.broker = broker;
        this.tradingMode = tradingMode;
        this.appKey = appKey;
        this.appSecret = appSecret;
        this.accountNo = accountNo;
    }

    public void updateKeys(String appKey, String appSecret, String accountNo) {
        this.appKey = appKey;
        this.appSecret = appSecret;
        this.accountNo = accountNo;
        this.accessToken = null;
        this.tokenExpiresAt = null;
    }

    public void updateTokenInfo(String accessToken, OffsetDateTime tokenExpiresAt) {
        this.accessToken = accessToken;
        this.tokenExpiresAt = tokenExpiresAt;
    }
}
