package com.atm.domain.chatbot.service;

import com.atm.domain.chatbot.dto.ChatbotRequest;
import com.atm.domain.chatbot.dto.ChatbotResponse;
import com.atm.domain.chatbot.model.ChatbotContext;
import com.atm.domain.chatbot.model.ChatbotSessionManager;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import com.atm.domain.chatbot.exception.ChatbotErrorCode;
import com.atm.global.exception.BusinessException;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatbotService {

    private final ChatClient chatClient;
    private final ChatbotSessionManager sessionManager;

    public ChatbotResponse handleChat(Long userId, ChatbotRequest request) {
        String purpose = request.getPurpose();
        Long strategyId = request.getStrategyId();

        ChatbotContext context = sessionManager.getOrCreateContext(userId, strategyId);

        if ("START".equalsIgnoreCase(purpose)) {
            return handleStart(context, strategyId);
        } else if ("TALK".equalsIgnoreCase(purpose)) {
            return handleTalk(context, request);
        } else {
            throw new BusinessException(ChatbotErrorCode.INVALID_PURPOSE_TYPE);
        }
    }

    private ChatbotResponse handleStart(ChatbotContext context, Long strategyId) {
        String welcomeMessage = "안녕하세요! 사용자님의 전략을 분석해 드릴까요? 필요하다면 다른 전략을 선택할 수도 있습니다.";

        List<ChatbotResponse.StrategyInfo> dummyList = List.of(
                ChatbotResponse.StrategyInfo.of(1L, "테스트 전략 A"),
                ChatbotResponse.StrategyInfo.of(2L, "테스트 전략 B"));

        context.addMessage("ASSISTANT", welcomeMessage);
        sessionManager.saveContext(context);

        return ChatbotResponse.of(welcomeMessage, dummyList);
    }

    private ChatbotResponse handleTalk(ChatbotContext context, ChatbotRequest request) {
        String userMessage = request.getMessage();
        if (userMessage == null || userMessage.trim().isEmpty()) {
            throw new BusinessException(ChatbotErrorCode.INVALID_PURPOSE_TYPE, "메시지는 필수입니다."); // CB-002 활용 혹은 커스텀
        }

        context.addMessage("USER", userMessage);

        String conversationHistory = context.getHistory().stream()
                .map(msg -> msg.getRole() + ": " + msg.getContent())
                .collect(Collectors.joining("\n"));

        String systemInstruction = "당신은 오트밀 서비스의 AI 투자 비서입니다. 답변 시 확정적인 수익을 보장하는 표현이나 단언적 표현(예: 무조건 오릅니다, 100% 안전합니다)을 절대 피하고, "
                +
                "제공된 지표를 기반으로 보수적이고 객관적인 관점에서 설명하세요. 모르는 것은 모른다고 답변하세요.";

        String augmentedPrompt = String.format(
                "%s\n\n이전 대화 기록:\n%s\n\n현재 유저의 질문: %s",
                systemInstruction, conversationHistory, userMessage);

        String aiResponse;
        try {
            aiResponse = chatClient.prompt()
                    .messages(new UserMessage(augmentedPrompt))
                    .call()
                    .content();
        } catch (Exception e) {
            log.error("Gemini AI API 통신 중 에러 발생: {}", e.getMessage(), e);
            throw new BusinessException(ChatbotErrorCode.CHATBOT_API_ERROR);
        }

        context.addMessage("ASSISTANT", aiResponse);
        sessionManager.saveContext(context);

        return ChatbotResponse.of(aiResponse, null);
    }
}
