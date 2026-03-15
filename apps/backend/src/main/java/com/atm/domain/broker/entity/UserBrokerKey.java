package com.atm.domain.broker.entity;

import com.atm.global.crypto.EncryptedStringConverter;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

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

    @Column(name = "trading_mode", nullable = false, length = 10)
    private String tradingMode;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "app_key", nullable = false, columnDefinition = "TEXT")
    private String appKey;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "app_secret", nullable = false, columnDefinition = "TEXT")
    private String appSecret;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "account_no", nullable = false, columnDefinition = "TEXT")
    private String accountNo;

    @Builder
    public UserBrokerKey(Long userId, String broker, String tradingMode,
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
    }
}
