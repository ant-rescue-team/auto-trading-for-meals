package com.atm.domain.chatbot.config;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ChatbotConfig {

    @Bean
    public ChatClient chatbotClient(ChatClient.Builder builder) {
        return builder.defaultSystem("당신은 오트밀(Auto Trading for Meals) 서비스의 전문 투자 컨설턴트입니다.")
                .build();
    }
}
