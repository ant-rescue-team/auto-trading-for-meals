package com.atm.domain.community.dto.request;

import com.atm.domain.community.entity.PostCategory;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class PostCreateRequest {
    private String title;
    private String content;
    private PostCategory category;
    private Long portfolioId; // 인증용 포트폴리오 (Nullable)
}
