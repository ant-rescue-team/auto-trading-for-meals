package com.atm.domain.community.entity;

import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import java.io.Serializable;

@NoArgsConstructor
@EqualsAndHashCode
public class PostLikeId implements Serializable {
    private Long post;
    private Long user;

    public PostLikeId(Long post, Long user) {
        this.post = post;
        this.user = user;
    }
}
