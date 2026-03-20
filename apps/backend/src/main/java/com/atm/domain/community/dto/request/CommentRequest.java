package com.atm.domain.community.dto.request;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class CommentRequest {
    private String content;
    private Long parentId; // 대댓글인 경우 부모 댓글 ID (null이면 최상위 댓글)
}
