package com.atm.domain.community.dto.request;

import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class PostUpdateRequest {
    private String title;
    private String content;
    private Long portfolioId; // 변경할 전략용 포트폴리오 ID (선택안함 시 null)
}
