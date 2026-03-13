package com.atm.domain.chatbot.repository;

import com.atm.domain.chatbot.model.ChatbotContext;
import org.springframework.data.repository.CrudRepository;

public interface ChatbotRedisRepository extends CrudRepository<ChatbotContext, Long> {
}
