package com.atm.domain.user.entity;

import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "social_id", nullable = false, unique = true, length = 255)
    private String socialId;

    @Column(nullable = false, length = 20)
    private String provider;

    @Column(unique = true, length = 255)
    private String nickname;

    @Column(name = "is_deleted", nullable = false)
    private boolean isDeleted = false;

    @Column(name = "last_viewed_symbol_id")
    private Long lastViewedSymbolId;

    @Column(name = "leaderboard_public_paper", nullable = false)
    private boolean leaderboardPublicPaper = true;

    @Column(name = "leaderboard_public_live", nullable = false)
    private boolean leaderboardPublicLive = true;

    @Column(name = "first_start", nullable = false)
    private boolean firstStart = true;

    @Builder
    public User(String socialId, String provider, String nickname) {
        this.socialId = socialId;
        this.provider = provider;
        this.nickname = nickname;
    }

    public void updateNickname(String nickname) {
        this.nickname = nickname;
    }

    public void updateLastViewedSymbolId(Long symbolId) {
        this.lastViewedSymbolId = symbolId;
    }

    public void updateLeaderboardDisclosure(String tradingMode, boolean isPublic) {
        if ("PAPER".equalsIgnoreCase(tradingMode)) {
            this.leaderboardPublicPaper = isPublic;
            return;
        }
        if ("LIVE".equalsIgnoreCase(tradingMode)) {
            this.leaderboardPublicLive = isPublic;
        }
    }

    public void completeFirstStart() {
        this.firstStart = false;
    }
}
