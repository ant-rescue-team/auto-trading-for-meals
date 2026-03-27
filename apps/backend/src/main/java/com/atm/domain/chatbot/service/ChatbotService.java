package com.atm.domain.chatbot.service;

import com.atm.domain.chatbot.dto.ChatbotRequest;
import com.atm.domain.chatbot.dto.ChatbotResponse;
import com.atm.domain.chatbot.model.ChatbotContext;
import com.atm.domain.chatbot.model.ChatbotSessionManager;
import com.atm.domain.chatbot.exception.ChatbotErrorCode;
import com.atm.domain.glossary.entity.Glossary;
import com.atm.domain.glossary.repository.GlossaryRepository;
import com.atm.global.exception.BusinessException;
import com.atm.domain.strategy.dto.response.StrategyFilterCatalogResponse;
import com.atm.domain.strategy.service.StrategyFilterTemplateService;
import com.fasterxml.jackson.databind.JsonNode;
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

import java.time.Duration;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Scanner;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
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
    private static final String GLOSSARY_STRATEGY_ID = "GLOSSARY";
    private static final String PORTFOLIO_MODE_CLARIFICATION_PROMPT =
            "좋아요. 먼저 기준을 맞출게요. 모의투자와 실전투자 중 어느 계좌 기준으로 평가할까요?";
    private static final int MAX_HISTORY_MESSAGES = 12;
    private static final int MAX_HISTORY_CHARS_PER_MESSAGE = 450;
    private static final int MAX_CONTEXT_CHARS = 1400;
    private static final Duration STREAM_TIMEOUT = Duration.ofSeconds(45);

    private enum GlossaryIntent {
        GREETING,
        MEANING,
        DETAIL,
        EXAMPLE,
        CAUTION,
        RELATED,
        THANKS,
        UNKNOWN
    }

    private record GlossaryTermPayload(
            String id,
            String termKo,
            String termEn,
            String category,
            String shortDefinition,
            String easyExplanation,
            String detailedDefinition,
            String examplePreview,
            List<String> cautionsPreview,
            List<String> whyItMattersPreview,
            List<String> relatedPreview
    ) {
    }

    private record GlossaryTermResolution(GlossaryTermPayload payload, boolean switchedTerm) {
    }

    private final ChatClient chatClient;
    private final ChatbotSessionManager sessionManager;
    private final ObjectMapper objectMapper;
    private final StrategyFilterTemplateService templateService;
    private final GlossaryRepository glossaryRepository;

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

    public Flux<ServerSentEvent<String>> handleStreamChat(Long userId, ChatbotRequest request, String traceId) {
        if (userId == null) {
            log.warn("ChatbotService 호출 시 userId가 null입니다. 토큰 만료 갱신 시 발생하는 정상적인 현상입니다.");
            return Flux.error(new BusinessException(ChatbotErrorCode.UNAUTHORIZED_USER));
        }

        String purpose = request.getPurpose();
        String strategyId = request.getStrategyId();

        ChatbotContext context = sessionManager.getOrCreateContext(userId, strategyId);

        if ("START".equalsIgnoreCase(purpose)) {
            if (traceId != null && !traceId.isBlank()) {
                log.info("[ChatbotStream] START traceId={} strategyId={}", traceId, strategyId);
            }
            ChatbotResponse response = handleStart(context, userId, request);
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("message")
                    .data(response.getAiMessage())
                    .build());
        } else if ("TALK".equalsIgnoreCase(purpose)) {
            return handleStreamTalk(context, request, traceId);
        } else {
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("error")
                    .data(ChatbotErrorCode.INVALID_PURPOSE_TYPE.getMessage())
                    .build());
        }
    }

    private ChatbotResponse handleStart(ChatbotContext context, Long userId, ChatbotRequest request) {
        if (isGlossaryMode(request)) {
            String welcomeMessage = "안녕하세요! 용어집 챗봇입니다. 궁금한 금융 용어를 물어보세요.";
            context.addMessage("ASSISTANT", welcomeMessage);
            sessionManager.saveContext(context);
            return ChatbotResponse.of(welcomeMessage);
        }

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

        String portfolioModeReply = tryBuildPortfolioModeClarificationReply(context, request, userMessage);
        if (portfolioModeReply != null) {
            context.addMessage("ASSISTANT", portfolioModeReply);
            sessionManager.saveContext(context);
            return ChatbotResponse.of(portfolioModeReply);
        }

        String strategyDiscoveryReply = tryBuildStrategyDiscoveryReply(request, userMessage);
        if (strategyDiscoveryReply != null) {
            context.addMessage("ASSISTANT", strategyDiscoveryReply);
            sessionManager.saveContext(context);
            return ChatbotResponse.of(strategyDiscoveryReply);
        }

        String instantGlossaryReply = tryBuildGlossaryFastReply(context, request, userMessage);
        if (instantGlossaryReply != null) {
            context.addMessage("ASSISTANT", instantGlossaryReply);
            sessionManager.saveContext(context);
            return ChatbotResponse.of(instantGlossaryReply);
        }

        boolean glossaryMode = isGlossaryMode(request);
        String conversationHistory = buildConversationHistory(context);
        String systemInstruction = buildSystemInstruction(glossaryMode);
        String contextStr = buildContextString(request);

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

    private Flux<ServerSentEvent<String>> handleStreamTalk(ChatbotContext context, ChatbotRequest request, String traceId) {
        String userMessage = request.getMessage();
        if (userMessage == null || userMessage.trim().isEmpty()) {
            return Flux.error(new BusinessException(ChatbotErrorCode.MISSING_MESSAGE));
        }

        context.addMessage("USER", userMessage);

        String portfolioModeReply = tryBuildPortfolioModeClarificationReply(context, request, userMessage);
        if (portfolioModeReply != null) {
            if (traceId != null && !traceId.isBlank()) {
                log.info("[ChatbotStream] TALK portfolio-mode-fastpath traceId={} chars={}",
                        traceId,
                        portfolioModeReply.length());
            }
            context.addMessage("ASSISTANT", portfolioModeReply);
            sessionManager.saveContext(context);
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("message")
                    .data(portfolioModeReply.replace("\n", "\\n"))
                    .build());
        }

        String strategyDiscoveryReply = tryBuildStrategyDiscoveryReply(request, userMessage);
        if (strategyDiscoveryReply != null) {
            if (traceId != null && !traceId.isBlank()) {
                log.info("[ChatbotStream] TALK strategy-discovery-fastpath traceId={} chars={}",
                        traceId,
                        strategyDiscoveryReply.length());
            }
            context.addMessage("ASSISTANT", strategyDiscoveryReply);
            sessionManager.saveContext(context);
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("message")
                    .data(strategyDiscoveryReply.replace("\n", "\\n"))
                    .build());
        }

        String instantGlossaryReply = tryBuildGlossaryFastReply(context, request, userMessage);
        if (instantGlossaryReply != null) {
            if (traceId != null && !traceId.isBlank()) {
                log.info("[ChatbotStream] TALK glossary-fastpath traceId={} chars={}",
                        traceId,
                        instantGlossaryReply.length());
            }
            context.addMessage("ASSISTANT", instantGlossaryReply);
            sessionManager.saveContext(context);
            return Flux.just(ServerSentEvent.<String>builder()
                    .event("message")
                    .data(instantGlossaryReply.replace("\n", "\\n"))
                    .build());
        }

        boolean glossaryMode = isGlossaryMode(request);
        String conversationHistory = buildConversationHistory(context);
        String systemInstruction = buildSystemInstruction(glossaryMode);
        String contextStr = buildContextString(request);

        String augmentedPrompt = String.format(
                "%s\n\n이전 대화 기록:\n%s%s\n\n현재 유저의 질문: %s",
                systemInstruction, conversationHistory, contextStr, userMessage);

        StringBuilder fullResponseBuilder = new StringBuilder();
        long streamStartedAt = System.nanoTime();
        AtomicBoolean firstTokenLogged = new AtomicBoolean(false);
        AtomicInteger chunkCount = new AtomicInteger(0);

        if (traceId != null && !traceId.isBlank()) {
            log.info("[ChatbotStream] TALK start traceId={} strategyId={} messageLength={} contextLength={} promptLength={} glossaryMode={}",
                    traceId,
                    request.getStrategyId(),
                    userMessage.length(),
                    request.getStrategyContext() != null ? request.getStrategyContext().length() : 0,
                    augmentedPrompt.length(),
                    glossaryMode);
        }

        return chatClient.prompt()
                .messages(new UserMessage(augmentedPrompt))
                .stream()
                .content()
                .timeout(STREAM_TIMEOUT)
                .doOnNext(content -> {
                    fullResponseBuilder.append(content);
                    int nextChunkCount = chunkCount.incrementAndGet();
                    if (traceId != null && !traceId.isBlank() && firstTokenLogged.compareAndSet(false, true)) {
                        log.info("[ChatbotStream] TALK first-token traceId={} elapsedMs={} firstChunkChars={}",
                                traceId,
                                elapsedMillis(streamStartedAt),
                                content.length());
                    }
                    if (traceId != null && !traceId.isBlank() && nextChunkCount % 100 == 0) {
                        log.info("[ChatbotStream] TALK streaming traceId={} elapsedMs={} chunkCount={} accumulatedChars={}",
                                traceId,
                                elapsedMillis(streamStartedAt),
                                nextChunkCount,
                                fullResponseBuilder.length());
                    }
                })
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
                .doOnComplete(() -> {
                    if (traceId != null && !traceId.isBlank()) {
                        log.info("[ChatbotStream] TALK complete traceId={} elapsedMs={} chunkCount={} totalChars={}",
                                traceId,
                                elapsedMillis(streamStartedAt),
                                chunkCount.get(),
                                fullResponseBuilder.length());
                    }
                })
                .onErrorResume(e -> {
                    log.error("Gemini AI API Stream Error: {} traceId={} elapsedMs={} chunkCount={}",
                            e.getMessage(),
                            traceId,
                            elapsedMillis(streamStartedAt),
                            chunkCount.get(),
                            e);
                    String partialResponse = fullResponseBuilder.toString();
                    if (!partialResponse.isBlank()) {
                        String partialClean = removeJsonBlock(partialResponse).trim();
                        context.addMessage("ASSISTANT", partialClean);
                        sessionManager.saveContext(context);
                        return Flux.just(ServerSentEvent.<String>builder()
                                .event("message")
                                .data(partialClean.replace("\n", "\\n"))
                                .build());
                    }
                    String glossaryFallback = tryBuildGlossaryFastReply(context, request, userMessage);
                    if (glossaryFallback != null) {
                        context.addMessage("ASSISTANT", glossaryFallback);
                        sessionManager.saveContext(context);
                        return Flux.just(ServerSentEvent.<String>builder()
                                .event("message")
                                .data(glossaryFallback.replace("\n", "\\n"))
                                .build());
                    }
                    return Flux.just(ServerSentEvent.<String>builder()
                            .event("error")
                            .data("응답이 지연되었습니다. 조금 더 구체적으로 질문해 주시면 빠르게 도와드릴게요.")
                            .build());
                });
    }

    private long elapsedMillis(long startedNanoTime) {
        return (System.nanoTime() - startedNanoTime) / 1_000_000L;
    }

    private boolean isGlossaryMode(ChatbotRequest request) {
        return request.getStrategyId() != null && GLOSSARY_STRATEGY_ID.equalsIgnoreCase(request.getStrategyId());
    }

    private String buildSystemInstruction(boolean glossaryMode) {
        if (glossaryMode) {
            return """
                    너는 금융 용어집 전용 설명 챗봇이다.
                    - 사용자가 물어본 용어를 쉬운 말로 먼저 설명하고, 필요하면 예시를 1개만 든다.
                    - 답변은 한국어로 간결하게 작성한다.
                    - 전략 추천/매매 지시/수익 보장은 하지 않는다.
                    - 모르는 내용은 추측하지 말고 모른다고 말한다.
                    """;
        }
        return getDynamicServiceGuide() + "\n\n" + strategyExamples;
    }

    private String buildConversationHistory(ChatbotContext context) {
        int historySize = context.getHistory().size();
        int fromIndex = Math.max(0, historySize - MAX_HISTORY_MESSAGES);
        return context.getHistory().subList(fromIndex, historySize).stream()
                .map(msg -> msg.getRole() + ": " + trimForPrompt(msg.getContent(), MAX_HISTORY_CHARS_PER_MESSAGE))
                .collect(Collectors.joining("\n"));
    }

    private String buildContextString(ChatbotRequest request) {
        String rawContext = request.getStrategyContext();
        if (rawContext == null || rawContext.trim().isEmpty()) {
            return "";
        }
        return "\n\n[현재 컨텍스트 정보]\n" + trimForPrompt(rawContext, MAX_CONTEXT_CHARS);
    }

    private String trimForPrompt(String text, int maxLength) {
        if (text == null) {
            return "";
        }
        if (text.length() <= maxLength) {
            return text;
        }
        return text.substring(0, maxLength) + "\n...(이하 생략)";
    }

    private String tryBuildGlossaryFastReply(ChatbotContext context, ChatbotRequest request, String userMessage) {
        String normalizedMessage = normalizeUserMessage(userMessage);
        boolean glossaryMode = isGlossaryMode(request);
        JsonNode root = null;

        if (glossaryMode) {
            String rawContext = request.getStrategyContext();
            if (rawContext == null || rawContext.isBlank()) {
                return "용어 설명을 위해 먼저 용어 하나를 선택해 주세요. 선택 후 질문하면 바로 설명해드릴게요.";
            }
            try {
                root = objectMapper.readTree(rawContext);
            } catch (Exception e) {
                log.debug("Failed to parse glossary context JSON", e);
                return "용어 설명을 위해 먼저 용어 하나를 선택해 주세요. 선택 후 질문하면 바로 설명해드릴게요.";
            }
        } else if (!isLikelyGlossaryQuestion(normalizedMessage)) {
            return null;
        }

        try {
            GlossaryTermPayload selectedPayload = parseSelectedTermPayload(root);
            GlossaryTermResolution resolution =
                    resolveGlossaryTerm(root, userMessage, selectedPayload);
            GlossaryTermPayload activeTerm = resolution.payload();

            if (activeTerm == null) {
                if (!glossaryMode) {
                    return null;
                }
                String searchQuery = root.path("filters").path("searchQuery").asText("");
                if (!searchQuery.isBlank()) {
                    return String.format(
                            "현재 검색어는 \"%s\"입니다. 목록에서 용어를 하나 선택해 주시면 바로 설명해드릴게요.",
                            searchQuery);
                }
                return "용어 설명을 위해 먼저 용어 하나를 선택해 주세요. 선택 후 질문하면 바로 설명해드릴게요.";
            }

            if (isCapabilityQuestion(normalizedMessage) && !resolution.switchedTerm()) {
                return """
                        가능합니다. 선택된 용어 말고도 다른 용어를 설명할 수 있어요.
                        예: "RSI 뜻", "PER 예시", "볼린저밴드 주의점"
                        용어집에 없는 개념은 일반 금융 지식으로 보완 설명할 수 있지만, 실시간 웹 정보는 보장되지 않을 수 있습니다.
                        """.trim();
            }

            String termKo = activeTerm.termKo();
            String termEn = activeTerm.termEn();
            String shortDefinition = activeTerm.shortDefinition();
            String easyExplanation = activeTerm.easyExplanation();
            String detailedDefinition = activeTerm.detailedDefinition();
            String category = activeTerm.category();
            String examplePreview = activeTerm.examplePreview();
            List<String> cautionsPreview = activeTerm.cautionsPreview();
            List<String> whyItMattersPreview = activeTerm.whyItMattersPreview();
            List<String> relatedPreview = activeTerm.relatedPreview();

            if (termKo.isBlank()) {
                return null;
            }

            String mainDefinition = !easyExplanation.isBlank()
                    ? easyExplanation
                    : (!shortDefinition.isBlank() ? shortDefinition : detailedDefinition);

            GlossaryIntent intent = classifyGlossaryIntent(normalizedMessage);
            if (intent == GlossaryIntent.GREETING) {
                return String.format(
                        "안녕하세요. 지금 보고 있는 용어는 %s%s입니다.\n뜻, 예시, 주의점, 관련 용어 중에서 궁금한 걸 말해 주세요.",
                        termKo,
                        termEn.isBlank() ? "" : " (" + termEn + ")");
            }
            if (intent == GlossaryIntent.THANKS) {
                return "도움이 되었다니 다행이에요. 이어서 궁금한 점 있으면 편하게 물어보세요.";
            }
            if (intent == GlossaryIntent.EXAMPLE) {
                if (!examplePreview.isBlank()) {
                    return String.format("%s 예시는 이렇게 볼 수 있어요.\n\n%s", termKo, examplePreview);
                }
                return String.format("%s의 대표 예시 데이터가 아직 없어요. 원하면 제가 상황을 가정해서 예시를 만들어 설명해드릴게요.", termKo);
            }
            if (intent == GlossaryIntent.CAUTION) {
                String cautionSummary = joinPreviewItems(cautionsPreview, 2);
                if (!cautionSummary.isBlank()) {
                    return String.format("%s 볼 때 특히 조심할 점은 %s 입니다.", termKo, cautionSummary);
                }
                return String.format("%s는 신호가 강해 보여도 단독으로 판단하지 말고 거래량/추세와 함께 확인하는 게 안전해요.", termKo);
            }
            if (intent == GlossaryIntent.RELATED) {
                if (!relatedPreview.isEmpty()) {
                    return String.format("%s와 같이 보면 좋은 용어는 %s 입니다.",
                            termKo,
                            joinPreviewItems(relatedPreview, 5));
                }
                return String.format("현재 %s의 관련 용어 데이터가 비어 있어요. 대신 용어 패널의 '관련 용어' 영역을 같이 확인해 주세요.", termKo);
            }
            if (intent == GlossaryIntent.DETAIL) {
                StringBuilder detailedReply = new StringBuilder();
                detailedReply.append(termKo).append("을(를) 조금 더 자세히 설명할게요.\n\n");
                if (!detailedDefinition.isBlank()) {
                    detailedReply.append(detailedDefinition);
                } else if (!mainDefinition.isBlank()) {
                    detailedReply.append(mainDefinition);
                }

                String whySummary = joinPreviewItems(whyItMattersPreview, 2);
                if (!whySummary.isBlank()) {
                    detailedReply.append("\n\n핵심 포인트: ").append(whySummary);
                }
                return detailedReply.toString().trim();
            }
            if (intent == GlossaryIntent.UNKNOWN) {
                if (resolution.switchedTerm()) {
                    intent = GlossaryIntent.MEANING;
                } else {
                    return String.format(
                            "질문 의도를 정확히 못 잡았어요. %s에 대해 `뜻`, `예시`, `주의점`, `관련 용어`, `상세 설명` 중 어떤 걸 원하시나요?",
                            termKo);
                }
            }

            if (intent == GlossaryIntent.UNKNOWN) {
                return String.format(
                        "질문 의도를 정확히 못 잡았어요. %s에 대해 `뜻`, `예시`, `주의점`, `관련 용어`, `상세 설명` 중 어떤 걸 원하시나요?",
                        termKo);
            }

            StringBuilder reply = new StringBuilder();
            reply.append(termKo);
            if (!termEn.isBlank()) {
                reply.append(" (").append(termEn).append(")");
            }
            if (!category.isBlank()) {
                reply.append(" · ").append(category);
            }
            reply.append("\n\n");

            boolean alreadyExplained = hasRecentDefinitionResponse(context, termKo);
            if (intent == GlossaryIntent.MEANING && alreadyExplained) {
                String conciseDefinition = !shortDefinition.isBlank() ? shortDefinition : mainDefinition;
                return String.format(
                        "요약하면 %s는 %s\n원하면 예시, 주의점, 관련 용어도 바로 설명해드릴게요.",
                        termKo,
                        conciseDefinition);
            }
            if (alreadyExplained) {
                reply.append("한 줄로 다시 정리하면: ");
            }
            if (!mainDefinition.isBlank()) {
                reply.append(mainDefinition).append("\n");
            }

            boolean wantDetail = intent == GlossaryIntent.DETAIL;
            if (wantDetail && !detailedDefinition.isBlank() && !detailedDefinition.equals(mainDefinition)) {
                reply.append("\n상세 설명: ").append(detailedDefinition).append("\n");
            }

            if (containsAny(normalizedMessage, "관련", "같이", "연관") && !relatedPreview.isEmpty()) {
                reply.append("\n관련 용어: ").append(joinPreviewItems(relatedPreview, 5)).append("\n");
            }

            reply.append("\n원하면 예시/주의점/관련 용어도 바로 이어서 설명해드릴게요.");
            return reply.toString().trim();
        } catch (Exception e) {
            log.debug("Failed to build glossary fast reply", e);
            return null;
        }
    }

    private String tryBuildStrategyDiscoveryReply(ChatbotRequest request, String userMessage) {
        if (isGlossaryMode(request)) {
            return null;
        }
        if ("NONE".equalsIgnoreCase(request.getStrategyId())) {
            return null;
        }

        String normalized = normalizeUserMessage(userMessage);
        boolean asksNewStrategy = containsAny(
                normalized,
                "새로운전략", "전략짜", "전략추천", "전략만들", "전략설계", "뭘해야", "뭐해야", "어떻게시작");
        boolean hasSpecificStyle = containsAny(
                normalized,
                "단기", "중기", "장기", "스윙", "추세", "돌파", "가치", "저변동", "평균회귀", "모멘텀");
        boolean asksDiversity = containsAny(
                normalized,
                "두개밖에", "2개밖에", "두가지", "다양", "여러개", "더많");

        if (!(asksNewStrategy || asksDiversity) || hasSpecificStyle) {
            return null;
        }

        return """
                좋아요. 2가지 말고 전략 타입을 넓게 고를 수 있어요. 아래에서 고르면 바로 맞춤 템플릿으로 만들어드릴게요.

                1) 단기 돌파 모멘텀형 (빠른 회전)
                2) 추세추종 스윙형 (중기 추세 탑승)
                3) 평균회귀 반등형 (과매도 반등 포착)
                4) 저변동 방어형 (낙폭 억제 우선)
                5) 가치+모멘텀 바벨형 (밸류와 추세 혼합)
                6) 유동성 우선 실전형 (슬리피지 최소화)

                번호 하나만 말해도 되고,
                기간(단기/중기/장기) + 리스크 성향(공격/중립/보수)으로 말해도 됩니다.
                """.trim();
    }

    private String tryBuildPortfolioModeClarificationReply(
            ChatbotContext context,
            ChatbotRequest request,
            String userMessage) {
        if (isGlossaryMode(request)) {
            return null;
        }
        if ("NONE".equalsIgnoreCase(request.getStrategyId())) {
            return null;
        }

        String normalized = normalizeUserMessage(userMessage);
        if (normalized.isBlank()) {
            return null;
        }

        if (isPortfolioEvaluationQuestion(normalized) && !hasExplicitTradingMode(normalized)) {
            String contextMode = extractPortfolioTradingMode(request);
            if ("LIVE".equalsIgnoreCase(contextMode)) {
                return PORTFOLIO_MODE_CLARIFICATION_PROMPT + " (현재 앱 모드: 실전투자)";
            }
            if ("PAPER".equalsIgnoreCase(contextMode)) {
                return PORTFOLIO_MODE_CLARIFICATION_PROMPT + " (현재 앱 모드: 모의투자)";
            }
            return PORTFOLIO_MODE_CLARIFICATION_PROMPT;
        }

        if (!isRecentPortfolioModeClarification(context)) {
            return null;
        }

        if (!isModeOnlyReply(normalized)) {
            return null;
        }

        String selectedMode = normalized.contains("실전")
                || normalized.contains("라이브")
                || normalized.contains("live")
                ? "LIVE"
                : "PAPER";
        String selectedModeKo = "LIVE".equals(selectedMode) ? "실전투자" : "모의투자";

        String contextMode = extractPortfolioTradingMode(request);
        if (contextMode != null && !contextMode.equalsIgnoreCase(selectedMode)) {
            String contextModeKo = "LIVE".equalsIgnoreCase(contextMode) ? "실전투자" : "모의투자";
            return String.format(
                    "확인했습니다. %s 기준 평가를 원하시는군요. 현재 연결된 데이터는 %s 기준이라 %s 모드로 전환한 뒤 같은 질문을 다시 주시면 바로 분석해드릴게요.",
                    selectedModeKo,
                    contextModeKo,
                    selectedModeKo);
        }

        return String.format(
                "%s 기준으로 볼게요. 이어서 `내 주식 어떤 거 같아?`라고 한 번만 더 물어보면 보유 종목 기준으로 평가해드릴게요.",
                selectedModeKo);
    }

    private boolean isPortfolioEvaluationQuestion(String normalizedMessage) {
        return containsAny(
                normalizedMessage,
                "내주식",
                "내종목",
                "보유종목",
                "포트폴리오",
                "내포트",
                "평가해",
                "어떤거같",
                "어때");
    }

    private boolean hasExplicitTradingMode(String normalizedMessage) {
        return containsAny(
                normalizedMessage,
                "모의",
                "실전",
                "라이브",
                "paper",
                "live");
    }

    private boolean isModeOnlyReply(String normalizedMessage) {
        return "모의".equals(normalizedMessage)
                || "모의투자".equals(normalizedMessage)
                || "실전".equals(normalizedMessage)
                || "실전투자".equals(normalizedMessage)
                || "라이브".equals(normalizedMessage)
                || "paper".equals(normalizedMessage)
                || "live".equals(normalizedMessage);
    }

    private boolean isRecentPortfolioModeClarification(ChatbotContext context) {
        if (context == null || context.getHistory().isEmpty()) {
            return false;
        }

        int checkedAssistantMessages = 0;
        for (int i = context.getHistory().size() - 1; i >= 0 && checkedAssistantMessages < 3; i--) {
            ChatbotContext.ChatMessageRecord record = context.getHistory().get(i);
            if (!"ASSISTANT".equalsIgnoreCase(record.getRole())) {
                continue;
            }
            checkedAssistantMessages += 1;
            String content = record.getContent();
            if (content != null && content.contains(PORTFOLIO_MODE_CLARIFICATION_PROMPT)) {
                return true;
            }
        }
        return false;
    }

    private String extractPortfolioTradingMode(ChatbotRequest request) {
        if (request == null || request.getStrategyContext() == null || request.getStrategyContext().isBlank()) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(request.getStrategyContext());
            String tradingMode = root.path("portfolioSnapshot").path("tradingMode").asText("");
            if ("LIVE".equalsIgnoreCase(tradingMode) || "PAPER".equalsIgnoreCase(tradingMode)) {
                return tradingMode.toUpperCase();
            }
            return null;
        } catch (Exception e) {
            log.debug("Failed to parse portfolio trading mode from strategyContext", e);
            return null;
        }
    }

    private boolean isCapabilityQuestion(String normalizedMessage) {
        return containsAny(
                normalizedMessage,
                "다른용어", "다른단어", "다른거", "못하나", "가능", "인터넷", "사전지식", "외부지식");
    }

    private GlossaryTermResolution resolveGlossaryTerm(
            JsonNode root,
            String userMessage,
            GlossaryTermPayload selectedPayload) {
        GlossaryTermPayload mentionedTerm = findMentionedGlossaryTerm(userMessage);
        if (mentionedTerm == null) {
            return new GlossaryTermResolution(selectedPayload, false);
        }
        boolean switched = selectedPayload == null || !mentionedTerm.id().equals(selectedPayload.id());
        return new GlossaryTermResolution(mentionedTerm, switched);
    }

    private GlossaryTermPayload parseSelectedTermPayload(JsonNode root) {
        if (root == null) {
            return null;
        }
        JsonNode selectedTerm = root.path("selectedTerm");
        if (selectedTerm.isMissingNode() || selectedTerm.isNull() || !selectedTerm.isObject()) {
            return null;
        }

        return new GlossaryTermPayload(
                selectedTerm.path("id").asText(""),
                selectedTerm.path("termKo").asText(""),
                selectedTerm.path("termEn").asText(""),
                selectedTerm.path("category").asText(""),
                selectedTerm.path("shortDefinition").asText(""),
                selectedTerm.path("easyExplanation").asText(""),
                selectedTerm.path("detailedDefinition").asText(""),
                selectedTerm.path("examplePreview").asText(""),
                toStringList(selectedTerm.path("cautionsPreview"), 5),
                toStringList(selectedTerm.path("whyItMattersPreview"), 5),
                toStringList(root.path("relatedPreview"), 8));
    }

    private GlossaryTermPayload findMentionedGlossaryTerm(String userMessage) {
        String query = extractCandidateSearchQuery(userMessage);
        if (query.isBlank()) {
            return null;
        }

        List<Glossary> candidates = glossaryRepository.searchByKeywordTrgm(query, 8);
        if (candidates.isEmpty()) {
            return null;
        }

        String normalizedMessage = normalizeUserMessage(userMessage);
        Glossary best = null;
        int bestScore = 0;
        for (Glossary candidate : candidates) {
            int score = scoreGlossaryCandidate(candidate, normalizedMessage);
            if (score > bestScore) {
                bestScore = score;
                best = candidate;
            }
        }

        if (best != null && bestScore >= 4) {
            return toGlossaryTermPayload(best);
        }
        return null;
    }

    private GlossaryTermPayload toGlossaryTermPayload(Glossary glossary) {
        return new GlossaryTermPayload(
                glossary.getId(),
                glossary.getTermKo() != null ? glossary.getTermKo() : "",
                glossary.getTermEn() != null ? glossary.getTermEn() : "",
                glossary.getCategory() != null ? glossary.getCategory() : "",
                glossary.getShortDefinition() != null ? glossary.getShortDefinition() : "",
                glossary.getEasyExplanation() != null ? glossary.getEasyExplanation() : "",
                glossary.getDetailedDefinition() != null ? glossary.getDetailedDefinition() : "",
                buildExamplePreview(glossary.getExamples()),
                safeStringList(glossary.getCautions(), 5),
                safeStringList(glossary.getWhyItMatters(), 5),
                safeStringList(glossary.getRelatedTerms(), 8));
    }

    private String extractCandidateSearchQuery(String userMessage) {
        if (userMessage == null) {
            return "";
        }
        String cleaned = userMessage
                .replaceAll("[^0-9A-Za-z가-힣\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
        if (cleaned.isBlank()) {
            return "";
        }

        String trimmed = cleaned
                .replaceAll("(?i)\\b(설명해줘|설명|뜻|의미|정의|알려줘|용어|다른|좀|해줘|뭐야|뭐임|뭔데|먼데|머임|무슨뜻|가능|못하나|인터넷|사전지식)\\b", " ")
                .replaceAll("\\s+", " ")
                .trim();

        if (!trimmed.isBlank()) {
            return trimmed.length() > 30 ? trimmed.substring(0, 30) : trimmed;
        }
        return cleaned.length() > 30 ? cleaned.substring(0, 30) : cleaned;
    }

    private int scoreGlossaryCandidate(Glossary glossary, String normalizedMessage) {
        int score = 0;
        if (containsNormalizedToken(normalizedMessage, glossary.getTermKo())) {
            score += 10;
        }
        if (containsNormalizedToken(normalizedMessage, glossary.getTermEn())) {
            score += 8;
        }
        if (glossary.getAliases() != null) {
            for (String alias : glossary.getAliases()) {
                if (containsNormalizedToken(normalizedMessage, alias)) {
                    score += 6;
                }
            }
        }
        if (glossary.getSearchKeywords() != null) {
            for (String keyword : glossary.getSearchKeywords()) {
                if (containsNormalizedToken(normalizedMessage, keyword)) {
                    score += 4;
                }
            }
        }
        return score;
    }

    private boolean containsNormalizedToken(String normalizedMessage, String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        String normalizedToken = normalizeUserMessage(token);
        if (normalizedToken.isBlank()) {
            return false;
        }
        return normalizedMessage.contains(normalizedToken);
    }

    private String buildExamplePreview(List<Map<String, String>> examples) {
        if (examples == null || examples.isEmpty()) {
            return "";
        }
        Map<String, String> first = examples.get(0);
        if (first == null) {
            return "";
        }
        String situation = first.getOrDefault("situation", "").trim();
        String explanation = first.getOrDefault("explanation", "").trim();
        if (situation.isBlank() && explanation.isBlank()) {
            return "";
        }
        if (situation.isBlank()) {
            return explanation;
        }
        if (explanation.isBlank()) {
            return situation;
        }
        return situation + ": " + explanation;
    }

    private List<String> safeStringList(List<String> values, int limit) {
        if (values == null || values.isEmpty() || limit <= 0) {
            return List.of();
        }
        return values.stream()
                .filter(v -> v != null && !v.isBlank())
                .limit(limit)
                .toList();
    }

    private List<String> toStringList(JsonNode node, int maxItems) {
        if (node == null || !node.isArray() || node.isEmpty() || maxItems <= 0) {
            return List.of();
        }

        java.util.ArrayList<String> items = new java.util.ArrayList<>();
        for (int i = 0; i < node.size() && items.size() < maxItems; i++) {
            String value = node.get(i).asText("");
            if (!value.isBlank()) {
                items.add(value);
            }
        }
        return items;
    }

    private GlossaryIntent classifyGlossaryIntent(String normalizedMessage) {
        if (normalizedMessage == null || normalizedMessage.isBlank()) {
            return GlossaryIntent.UNKNOWN;
        }

        if (isGreetingMessage(normalizedMessage)) {
            return GlossaryIntent.GREETING;
        }
        if (containsAny(normalizedMessage, "고마워", "고마워요", "감사", "ㄱㅅ")) {
            return GlossaryIntent.THANKS;
        }

        int meaningScore = scoreIntentByLexicon(
                normalizedMessage,
                "뜻", "의미", "설명", "뭐야", "뭔데", "먼데", "머야", "머임", "정의", "알려줘", "요약");
        int detailScore = scoreIntentByLexicon(
                normalizedMessage,
                "자세", "상세", "깊게", "원리", "왜", "어떻게", "차이", "계산", "기준");
        int exampleScore = scoreIntentByLexicon(
                normalizedMessage,
                "예시", "사례", "예를", "실전", "상황", "케이스");
        int cautionScore = scoreIntentByLexicon(
                normalizedMessage,
                "주의", "리스크", "위험", "조심", "함정", "손실", "주의점");
        int relatedScore = scoreIntentByLexicon(
                normalizedMessage,
                "관련", "연관", "비슷", "같은", "같이", "유사");

        if (detailScore > meaningScore && detailScore >= exampleScore && detailScore >= cautionScore && detailScore >= relatedScore) {
            return GlossaryIntent.DETAIL;
        }
        if (exampleScore > meaningScore && exampleScore >= cautionScore && exampleScore >= relatedScore) {
            return GlossaryIntent.EXAMPLE;
        }
        if (cautionScore > meaningScore && cautionScore >= relatedScore) {
            return GlossaryIntent.CAUTION;
        }
        if (relatedScore > meaningScore) {
            return GlossaryIntent.RELATED;
        }

        int topScore = Math.max(meaningScore,
                Math.max(detailScore, Math.max(exampleScore, Math.max(cautionScore, relatedScore))));
        if (topScore <= 0) {
            if (normalizedMessage.length() <= 10) {
                return GlossaryIntent.MEANING;
            }
            return GlossaryIntent.UNKNOWN;
        }
        return GlossaryIntent.MEANING;
    }

    private int scoreIntentByLexicon(String text, String... keywords) {
        int score = 0;
        for (String keyword : keywords) {
            if (text.contains(keyword)) {
                score += keyword.length() >= 2 ? 3 : 2;
                continue;
            }
            if (isFuzzyMatch(text, keyword)) {
                score += 1;
            }
        }
        return score;
    }

    private boolean isFuzzyMatch(String text, String keyword) {
        if (text == null || keyword == null || text.isBlank() || keyword.isBlank()) {
            return false;
        }
        if (text.length() > 8 || keyword.length() > 8) {
            return false;
        }
        return levenshteinDistance(text, keyword) <= 1;
    }

    private int levenshteinDistance(String left, String right) {
        int n = left.length();
        int m = right.length();
        if (n == 0) return m;
        if (m == 0) return n;

        int[] prev = new int[m + 1];
        int[] curr = new int[m + 1];

        for (int j = 0; j <= m; j++) {
            prev[j] = j;
        }

        for (int i = 1; i <= n; i++) {
            curr[0] = i;
            for (int j = 1; j <= m; j++) {
                int cost = left.charAt(i - 1) == right.charAt(j - 1) ? 0 : 1;
                curr[j] = Math.min(
                        Math.min(curr[j - 1] + 1, prev[j] + 1),
                        prev[j - 1] + cost);
            }
            int[] tmp = prev;
            prev = curr;
            curr = tmp;
        }

        return prev[m];
    }

    private boolean hasRecentDefinitionResponse(ChatbotContext context, String termKo) {
        int checked = 0;
        for (int i = context.getHistory().size() - 1; i >= 0 && checked < 6; i--) {
            ChatbotContext.ChatMessageRecord record = context.getHistory().get(i);
            if (!"ASSISTANT".equalsIgnoreCase(record.getRole())) {
                continue;
            }
            checked += 1;
            String content = record.getContent();
            if (content != null && content.contains(termKo)) {
                return true;
            }
        }
        return false;
    }

    private String normalizeUserMessage(String message) {
        if (message == null) {
            return "";
        }
        return message.toLowerCase().replace(" ", "");
    }

    private boolean isGreetingMessage(String normalizedMessage) {
        return containsAny(normalizedMessage,
                "안녕", "ㅎㅇ", "반가", "hello", "hi", "하이", "헬로");
    }

    private String joinPreviewItems(List<String> items, int maxItems) {
        if (items == null || items.isEmpty() || maxItems <= 0) {
            return "";
        }

        StringBuilder builder = new StringBuilder();
        int limit = Math.min(items.size(), maxItems);
        for (int i = 0; i < limit; i++) {
            String value = items.get(i);
            if (value.isBlank()) {
                continue;
            }
            if (builder.length() > 0) {
                builder.append(", ");
            }
            builder.append(value);
        }

        return builder.toString();
    }

    private boolean containsAny(String text, String... keywords) {
        if (text == null) {
            return false;
        }
        for (String keyword : keywords) {
            if (text.contains(keyword)) {
                return true;
            }
        }
        return false;
    }

    private boolean isLikelyGlossaryQuestion(String normalizedMessage) {
        return containsAny(
                normalizedMessage,
                "뜻", "의미", "뭐야", "뭐임", "뭔데", "먼데", "머임", "설명", "용어", "정의", "무슨뜻");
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
