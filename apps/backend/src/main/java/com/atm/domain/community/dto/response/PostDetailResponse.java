package com.atm.domain.community.dto.response;

import com.atm.domain.community.entity.Post;
import com.atm.domain.community.entity.PostCategory;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class PostDetailResponse {
    private Long id;
    private PostCategory category;
    private String author;
    private String title;
    private String content;
    private LocalDateTime time;
    private int views;
    private int likes;
    private int comments;
    @JsonProperty("isLiked")
    private boolean isLiked;
    @JsonProperty("isOwner")
    private boolean isOwner;
    
    // 이 게시글에 달린 전체 댓글 목록
    private java.util.List<CommentResponse> commentsList;
    
    // 수익률 연동 정보
    private PortfolioCertification certification;

    @Getter
    @Builder
    public static class PortfolioCertification {
        private String roi;
        private String mdd;
        private String winRate;
    }

    public static PostDetailResponse from(Post post, int likesCount, int commentsCount, boolean isLiked, java.util.List<CommentResponse> commentsList, boolean isOwner) {
        PortfolioCertification cert = null;
        if (post.getPortfolio() != null) {
            cert = PortfolioCertification.builder()
                    .roi(post.getPortfolio().getCumulativeReturn().toString() + "%")
                    .mdd(post.getPortfolio().getMdd().toString() + "%")
                    .winRate(post.getPortfolio().getWinRate().toString() + "%")
                    .build();
        }

        return PostDetailResponse.builder()
                .id(post.getId())
                .category(post.getCategory())
                .author(post.getUser().getNickname())
                .title(post.getTitle())
                .content(post.getContent())
                .time(post.getCreatedAt())
                .views(post.getViewCount())
                .likes(likesCount)
                .comments(commentsCount)
                .isLiked(isLiked)
                .isOwner(isOwner)
                .commentsList(commentsList)
                .certification(cert)
                .build();
    }
}
