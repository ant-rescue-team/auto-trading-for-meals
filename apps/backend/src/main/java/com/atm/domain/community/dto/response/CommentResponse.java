package com.atm.domain.community.dto.response;

import com.atm.domain.community.entity.Comment;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Getter
@Builder
public class CommentResponse {
    private Long id;
    private Long parentId;
    private String author;
    private String content;
    private LocalDateTime time;
    @JsonProperty("isOwner")
    private boolean isOwner;
    private List<CommentResponse> children;

    public static CommentResponse from(Comment comment, Long currentUserId) {
        boolean owner = currentUserId != null && comment.getUser().getId().equals(currentUserId);

        List<CommentResponse> childResponses = comment.getChildren() != null
                ? comment.getChildren().stream()
                    .map(child -> CommentResponse.from(child, currentUserId))
                    .collect(Collectors.toList())
                : List.of();

        return CommentResponse.builder()
                .id(comment.getId())
                .parentId(comment.getParent() != null ? comment.getParent().getId() : null)
                .author(comment.getUser().getNickname())
                .content(comment.getContent())
                .time(comment.getCreatedAt())
                .isOwner(owner)
                .children(childResponses)
                .build();
    }
}
