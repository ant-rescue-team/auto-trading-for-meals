package com.atm.domain.chatbot.model;

import com.atm.domain.chatbot.repository.ChatbotRedisRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@RequiredArgsConstructor
public class ChatbotSessionManager {

    private final ChatbotRedisRepository chatbotRedisRepository;

    public ChatbotContext getOrCreateContext(Long userId, String strategyId) {
        Optional<ChatbotContext> optionalContext = chatbotRedisRepository.findById(userId);

        if (optionalContext.isPresent()) {
            ChatbotContext context = optionalContext.get();
            if (!strategyId.equals(context.getActiveStrategyId())) {
                context.switchStrategy(strategyId);
                return chatbotRedisRepository.save(context);
            }
            return context;
        }

        ChatbotContext newContext = ChatbotContext.builder()
                .userId(userId)
                .activeStrategyId(strategyId)
                .build();

        return chatbotRedisRepository.save(newContext);
    }

    public ChatbotContext saveContext(ChatbotContext context) {
        return chatbotRedisRepository.save(context);
    }

    public void deleteContext(Long userId) {
        chatbotRedisRepository.deleteById(userId);
    }
}
