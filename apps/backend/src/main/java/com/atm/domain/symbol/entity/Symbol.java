package com.atm.domain.symbol.entity;

import com.atm.domain.symbol.enums.Market;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Entity
@Table(name = "symbols")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Symbol extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 12)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Market market;

    @Column(nullable = false, length = 16)
    private String type;

    @Column(length = 120)
    private String sector;

    @Column(columnDefinition = "TEXT")
    private String industry;

    @Column(name = "industry_code", length = 40)
    private String industryCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "industry_id")
    private Industry industryCategory;

    @Column(nullable = false, length = 3, columnDefinition = "CHAR(3)")
    private String currency = "KRW";

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @Column(name = "is_administrative_issue", nullable = false)
    private boolean isAdministrativeIssue = false;

    @Column(name = "is_trading_halted", nullable = false)
    private boolean isTradingHalted = false;

    @Column(name = "listed_at")
    private LocalDate listedAt;

    @Column(name = "delisted_at")
    private LocalDate delistedAt;

    @Column(name = "sector_major", length = 120)
    private String sectorMajor;

    @Column(name = "sector_minor", columnDefinition = "TEXT")
    private String sectorMinor;

    @Column(name = "is_kospi200", nullable = false)
    private boolean isKospi200 = false;

    @Column(name = "is_krx300", nullable = false)
    private boolean isKrx300 = false;
}
