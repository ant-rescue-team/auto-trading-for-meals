package com.atm.domain.chatbot.model;

import lombok.Builder;
import lombok.Getter;
import org.springframework.data.annotation.Id;
import org.springframework.data.redis.core.RedisHash;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@RedisHash(value = "chatbot:session", timeToLive = 3600) // TTL 1시간 (3600초)
public class ChatbotContext {

    @Id
    private Long userId; // Redis Key -> "chatbot:session:" + userId

    private Long activeStrategyId;

    // Spring AI의 org.springframework.ai.chat.messages.Message 류를 직렬화하기 복잡하므로
    // String 형태의 히스토리를 저장 (역할별 파싱 필요 시 보완)
    private List<ChatMessageRecord> history;

    private LocalDateTime lastUpdate;

    @Builder
    public ChatbotContext(Long userId, Long activeStrategyId) {
        this.userId = userId;
        this.activeStrategyId = activeStrategyId;
        this.history = new ArrayList<>();
        this.lastUpdate = LocalDateTime.now();
    }

    public void addMessage(String role, String content) {
        this.history.add(new ChatMessageRecord(role, content));
        this.lastUpdate = LocalDateTime.now();
    }

    public void switchStrategy(Long newStrategyId) {
        this.activeStrategyId = newStrategyId;
        this.history.clear(); // 전략 변경 시 맥락 초기화
        this.lastUpdate = LocalDateTime.now();
    }

    @Getter
    public static class ChatMessageRecord {
        private String role; // "USER", "ASSISTANT", "SYSTEM" 등
        private String content;

        public ChatMessageRecord() {
        }

        public ChatMessageRecord(String role, String content) {
            this.role = role;
            this.content = content;
        }
    }
}
