package com.atm.domain.chatbot.service;

import com.atm.domain.chatbot.dto.ChatbotRequest;
import com.atm.domain.chatbot.dto.ChatbotResponse;
import com.atm.domain.chatbot.model.ChatbotContext;
import com.atm.domain.chatbot.model.ChatbotSessionManager;
import com.atm.domain.chatbot.exception.ChatbotErrorCode;
import com.atm.global.exception.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Scanner;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ChatbotService {

    private static final Pattern JSON_BLOCK_PATTERN =
            Pattern.compile("```json\\s*([\\s\\S]*?)```", Pattern.CASE_INSENSITIVE);

    private final ChatClient chatClient;
    private final ChatbotSessionManager sessionManager;
    private final ObjectMapper objectMapper;

    @Value("classpath:/prompts/Service_Guide.md")
    private Resource serviceGuideResource;

    @Value("classpath:/prompts/Strategy_Examples.md")
    private Resource strategyExamplesResource;

    private String serviceGuide;
    private String strategyExamples;

    @PostConstruct
    public void init() {
        this.serviceGuide = readResource(serviceGuideResource, "Service_Guide.md");
        this.strategyExamples = readResource(strategyExamplesResource, "Strategy_Examples.md");
        log.info("ChatbotService 리소스 로드 완료: Service_Guide, Strategy_Examples");
    }

    public ChatbotResponse handleChat(Long userId, ChatbotRequest request) {
        if (userId == null) {
            log.error("ChatbotService 호출 시 userId가 null입니다. 인증 오류가 의심됩니다.");
            throw new BusinessException(ChatbotErrorCode.UNAUTHORIZED_USER);
        }
        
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
            throw new BusinessException(ChatbotErrorCode.INVALID_PURPOSE_TYPE, "메시지는 필수입니다.");
        }

        context.addMessage("USER", userMessage);

        String conversationHistory = context.getHistory().stream()
                .map(msg -> msg.getRole() + ": " + msg.getContent())
                .collect(Collectors.joining("\n"));

        String systemInstruction = serviceGuide + "\n\n" + strategyExamples;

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

        ChatbotResponse.RecommendedStrategy recommendedStrategy = extractRecommendedStrategy(aiResponse);
        String cleanMessage = removeJsonBlock(aiResponse).trim();

        context.addMessage("ASSISTANT", cleanMessage);
        sessionManager.saveContext(context);

        if (recommendedStrategy != null) {
            return ChatbotResponse.withStrategy(cleanMessage, recommendedStrategy);
        }
        return ChatbotResponse.of(cleanMessage, null);
    }

    private String readResource(Resource resource, String fileName) {
        try (Scanner s = new Scanner(resource.getInputStream(), StandardCharsets.UTF_8).useDelimiter("\\A")) {
            return s.hasNext() ? s.next() : "";
        } catch (Exception e) {
            log.error("프롬프트 리소스 파일을 읽는 중 에러 발생 ({}): {}", fileName, e.getMessage());
            return "";
        }
    }

    private ChatbotResponse.RecommendedStrategy extractRecommendedStrategy(String aiResponse) {
        Matcher matcher = JSON_BLOCK_PATTERN.matcher(aiResponse);
        if (!matcher.find()) {
            return null;
        }

        String jsonString = matcher.group(1).trim();
        try {
            return objectMapper.readValue(jsonString, ChatbotResponse.RecommendedStrategy.class);
        } catch (Exception e) {
            log.warn("AI 전략 JSON 파싱 실패 — 텍스트 응답으로만 처리합니다. JSON: {}", jsonString, e);
            return null;
        }
    }

    private String removeJsonBlock(String aiResponse) {
        return JSON_BLOCK_PATTERN.matcher(aiResponse).replaceAll("").trim();
    }
}
