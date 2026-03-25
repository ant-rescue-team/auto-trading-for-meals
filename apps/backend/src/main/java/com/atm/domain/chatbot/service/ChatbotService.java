package com.atm.domain.chatbot.service;

import com.atm.domain.chatbot.dto.ChatbotRequest;
import com.atm.domain.chatbot.dto.ChatbotResponse;
import com.atm.domain.chatbot.model.ChatbotContext;
import com.atm.domain.chatbot.model.ChatbotSessionManager;
import com.atm.domain.chatbot.exception.ChatbotErrorCode;
import com.atm.global.exception.BusinessException;
import com.atm.domain.strategy.dto.response.StrategyFilterCatalogResponse;
import com.atm.domain.strategy.service.StrategyFilterTemplateService;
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
import java.util.Scanner;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import reactor.core.publisher.Flux;
import org.springframework.http.codec.ServerSentEvent;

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
    private final StrategyFilterTemplateService templateService;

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
        String strategyId = request.getStrategyId();

        ChatbotContext context = sessionManager.getOrCreateContext(userId, strategyId);

        if ("START".equalsIgnoreCase(purpose)) {
            return handleStart(context, userId, request);
        } else if ("TALK".equalsIgnoreCase(purpose)) {
            return handleTalk(context, request);
        } else {
            throw new BusinessException(ChatbotErrorCode.INVALID_PURPOSE_TYPE);
        }
    }

    public Flux<ServerSentEvent<String>> handleStreamChat(Long userId, ChatbotRequest request) {
        if (userId == null) {
            log.warn("ChatbotService 호출 시 userId가 null입니다. 토큰 만료 갱신 시 발생하는 정상적인 현상입니다.");
            return Flux.error(new BusinessException(ChatbotErrorCode.UNAUTHORIZED_USER));
        }

        String purpose = request.getPurpose();
        String strategyId = request.getStrategyId();

        ChatbotContext context = sessionManager.getOrCreateContext(userId, strategyId);

        if ("START".equalsIgnoreCase(purpose)) {
            ChatbotResponse response = handleStart(context, userId, request);
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("message")
                    .data(response.getAiMessage())
                    .build());
        } else if ("TALK".equalsIgnoreCase(purpose)) {
            return handleStreamTalk(context, request);
        } else {
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("error")
                    .data(ChatbotErrorCode.INVALID_PURPOSE_TYPE.getMessage())
                    .build());
        }
    }

    private ChatbotResponse handleStart(ChatbotContext context, Long userId, ChatbotRequest request) {
        if ("NONE".equalsIgnoreCase(request.getStrategyId())) {
            String welcomeMessage = "안녕하세요! 무엇을 도와드릴까요?";
            context.addMessage("ASSISTANT", welcomeMessage);
            sessionManager.saveContext(context);
            return ChatbotResponse.of(welcomeMessage);
        }

        String strategyName = "선택하신 전략";
        if (request.getStrategyContext() != null && !request.getStrategyContext().trim().isEmpty()) {
            try {
                com.fasterxml.jackson.databind.JsonNode rootNode = objectMapper.readTree(request.getStrategyContext());
                if (rootNode.has("name") && rootNode.get("name").asText() != null) {
                    strategyName = rootNode.get("name").asText();
                }
            } catch (Exception e) {
                log.warn("Failed to parse strategyContext in START request", e);
            }
        }
        String welcomeMessage;
        if (context.getHistory().isEmpty()) {
            welcomeMessage = String.format("안녕하세요! **%s**을(를) 분석해 드릴까요? 필요하다면 다른 전략을 추천해드릴 수도 있습니다.", strategyName);
        } else {
            welcomeMessage = String.format("**%s**(으)로 전략이 변경되었습니다. 이 전략에 대해 무엇을 도와드릴까요?", strategyName);
        }

        context.addMessage("ASSISTANT", welcomeMessage);
        sessionManager.saveContext(context);

        return ChatbotResponse.of(welcomeMessage);
    }

    private ChatbotResponse handleTalk(ChatbotContext context, ChatbotRequest request) {
        String userMessage = request.getMessage();
        if (userMessage == null || userMessage.trim().isEmpty()) {
            throw new BusinessException(ChatbotErrorCode.MISSING_MESSAGE);
        }

        context.addMessage("USER", userMessage);

        String conversationHistory = context.getHistory().stream()
                .map(msg -> msg.getRole() + ": " + msg.getContent())
                .collect(Collectors.joining("\n"));

        String systemInstruction = getDynamicServiceGuide() + "\n\n" + strategyExamples;

        String contextStr = (request.getStrategyContext() != null && !request.getStrategyContext().trim().isEmpty())
                ? "\n\n[현재 선택된 사용자 전략 정보]\n" + request.getStrategyContext()
                : "";

        String augmentedPrompt = String.format(
                "%s\n\n이전 대화 기록:\n%s%s\n\n현재 유저의 질문: %s",
                systemInstruction, conversationHistory, contextStr, userMessage);

        String aiResponse;
        try {
            aiResponse = chatClient.prompt()
                    .messages(new UserMessage(augmentedPrompt))
                    .call()
                    .content();
        } catch (Exception e) {
            log.error("Gemini AI API Error: {}", e.getMessage(), e);
            throw new BusinessException(ChatbotErrorCode.CHATBOT_API_ERROR);
        }

        ChatbotResponse.RecommendedStrategy recommendedStrategy = extractRecommendedStrategy(aiResponse);
        String cleanMessage = removeJsonBlock(aiResponse).trim();

        context.addMessage("ASSISTANT", cleanMessage);
        sessionManager.saveContext(context);

        if (recommendedStrategy != null) {
            return ChatbotResponse.builder()
                    .aiMessage(cleanMessage)
                    .recommendedStrategy(recommendedStrategy)
                    .build();
        }
        return ChatbotResponse.of(cleanMessage);
    }

    private Flux<ServerSentEvent<String>> handleStreamTalk(ChatbotContext context, ChatbotRequest request) {
        String userMessage = request.getMessage();
        if (userMessage == null || userMessage.trim().isEmpty()) {
            return Flux.error(new BusinessException(ChatbotErrorCode.MISSING_MESSAGE));
        }

        context.addMessage("USER", userMessage);

        String conversationHistory = context.getHistory().stream()
                .map(msg -> msg.getRole() + ": " + msg.getContent())
                .collect(Collectors.joining("\n"));

        String systemInstruction = getDynamicServiceGuide() + "\n\n" + strategyExamples;

        String contextStr = (request.getStrategyContext() != null && !request.getStrategyContext().trim().isEmpty())
                ? "\n\n[현재 선택된 사용자 전략 정보]\n" + request.getStrategyContext()
                : "";

        String augmentedPrompt = String.format(
                "%s\n\n이전 대화 기록:\n%s%s\n\n현재 유저의 질문: %s",
                systemInstruction, conversationHistory, contextStr, userMessage);

        StringBuilder fullResponseBuilder = new StringBuilder();

        return chatClient.prompt()
                .messages(new UserMessage(augmentedPrompt))
                .stream()
                .content()
                .doOnNext(fullResponseBuilder::append)
                .map(content -> ServerSentEvent.<String>builder()
                        .event("message")
                        .data(content.replace("\n", "\\n"))
                        .build())
                .concatWith(Flux.defer(() -> {
                    String fullResponse = fullResponseBuilder.toString();
                    ChatbotResponse.RecommendedStrategy recommendedStrategy = extractRecommendedStrategy(fullResponse);
                    String cleanMessage = removeJsonBlock(fullResponse).trim();

                    context.addMessage("ASSISTANT", cleanMessage);
                    sessionManager.saveContext(context);

                    if (recommendedStrategy != null) {
                        try {
                            String strategyJson = objectMapper.writeValueAsString(recommendedStrategy);
                            return Flux.just(ServerSentEvent.<String>builder()
                                    .event("strategy")
                                    .data(strategyJson)
                                    .build());
                        } catch (Exception e) {
                            log.warn("Failed to serialize strategy for SSE", e);
                            return Flux.empty();
                        }
                    }
                    return Flux.empty();
                }))
                .onErrorResume(e -> {
                    log.error("Gemini AI API Stream Error: {}", e.getMessage(), e);
                    String partialResponse = fullResponseBuilder.toString();
                    if (!partialResponse.isBlank()) {
                        String partialClean = removeJsonBlock(partialResponse).trim();
                        context.addMessage("ASSISTANT", partialClean);
                        sessionManager.saveContext(context);
                    }
                    return Flux.just(ServerSentEvent.<String>builder()
                            .event("error")
                            .data("에러가 발생했습니다.")
                            .build());
                });
    }

    private String readResource(Resource resource, String fileName) {
        try (Scanner s = new Scanner(resource.getInputStream(), StandardCharsets.UTF_8).useDelimiter("\\A")) {
            return s.hasNext() ? s.next() : "";
        } catch (Exception e) {
            log.error("프롬프트 리소스 파일을 읽는 중 에러 발생 ({}): {}", fileName, e.getMessage());
            return "";
        }
    }

    private String getDynamicServiceGuide() {
        String baseGuide = this.serviceGuide;
        try {
            StrategyFilterCatalogResponse catalog = templateService.getCatalog();
            if (catalog != null && catalog.getSectionPolicies() != null) {
                for (var policy : catalog.getSectionPolicies()) {
                    String limitText;
                    if (policy.getMinSelectable() != null && policy.getMaxSelectable() != null) {
                        if (policy.getMinSelectable().equals(policy.getMaxSelectable())) {
                            limitText = policy.getMinSelectable() + "개 필수 선택";
                        } else {
                            limitText = policy.getMinSelectable() + " ~ " + policy.getMaxSelectable() + "개 선택";
                        }
                    } else {
                        limitText = "";
                    }
                    if (policy.getSection() != null) {
                        String placeholder = "{{" + policy.getSection().toUpperCase() + "_LIMIT}}";
                        baseGuide = baseGuide.replace(placeholder, limitText);
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Failed to generate dynamic service guide.", e);
        }
        return baseGuide;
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
            log.warn("AI Strategy JSON Parse Failed: {}", jsonString, e);
            return null;
        }
    }

    private String removeJsonBlock(String aiResponse) {
        return JSON_BLOCK_PATTERN.matcher(aiResponse).replaceAll("").trim();
    }
}
