package com.atm.domain.community.dto.response;

import com.atm.domain.community.entity.Post;
import com.atm.domain.community.entity.PostCategory;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class PostListResponse {
    private Long id;
    private PostCategory category;
    private String title;
    private String author;
    private LocalDateTime time;
    private int views;
    private int likes;
    private int comments;
    
    // 수익률 연동 정보
    private PortfolioCertification certification;

    @Getter
    @Builder
    public static class PortfolioCertification {
        private String roi;
        private String mdd;
        private String winRate;
    }

    public static PostListResponse from(Post post, int likesCount, int commentsCount) {
        PortfolioCertification cert = null;
        if (post.getPortfolio() != null) {
            cert = PortfolioCertification.builder()
                    .roi(post.getPortfolio().getCumulativeReturn().toString() + "%")
                    .mdd(post.getPortfolio().getMdd().toString() + "%")
                    .winRate(post.getPortfolio().getWinRate().toString() + "%")
                    .build();
        }

        return PostListResponse.builder()
                .id(post.getId())
                .category(post.getCategory())
                .title(post.getTitle())
                .author(post.getUser().getNickname())
                .time(post.getCreatedAt())
                .views(post.getViewCount())
                .likes(likesCount)
                .comments(commentsCount)
                .certification(cert)
                .build();
    }
}
