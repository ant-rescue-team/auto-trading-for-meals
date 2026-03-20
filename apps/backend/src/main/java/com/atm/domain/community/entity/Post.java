package com.atm.domain.community.entity;

import com.atm.domain.portfolio.entity.PortfolioAccount;
import com.atm.domain.user.entity.User;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Formula;

@Entity
@Table(name = "posts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Post extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PostCategory category;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id")
    private PortfolioAccount portfolio;

    @Column(name = "view_count", nullable = false)
    private int viewCount = 0;

    // N+1 방지: 서브쿼리로 좋아요 수를 객체 로드 시 한 번에 가져옴
    @Formula("(select count(*) from post_likes pl where pl.post_id = id)")
    private int likesCount;

    // N+1 방지: 서브쿼리로 댓글 수를 객체 로드 시 한 번에 가져옴
    @Formula("(select count(*) from comments c where c.post_id = id)")
    private int commentsCount;

    @Builder
    public Post(User user, PostCategory category, String title, String content, PortfolioAccount portfolio) {
        this.user = user;
        this.category = category;
        this.title = title;
        this.content = content;
        this.portfolio = portfolio;
    }

    public void updatePost(String title, String content) {
        this.title = title;
        this.content = content;
    }

    public void updatePortfolio(PortfolioAccount portfolio) {
        this.portfolio = portfolio;
    }

    public void incrementViewCount() {
        this.viewCount++;
    }

    public void addViewCount(int count) {
        this.viewCount += count;
    }
}
