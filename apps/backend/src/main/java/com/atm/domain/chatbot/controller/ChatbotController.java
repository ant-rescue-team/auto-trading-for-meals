package com.atm.domain.chatbot.controller;

import com.atm.domain.chatbot.dto.ChatbotRequest;
import com.atm.domain.chatbot.dto.ChatbotResponse;
import com.atm.domain.chatbot.service.ChatbotService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;

@Slf4j
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/chat")
public class ChatbotController {

    private final ChatbotService chatbotService;

    @PostMapping
    public ApiResponse<ChatbotResponse> chat(
            @AuthenticationPrincipal Long userId,
            @RequestBody @Valid ChatbotRequest request) {

        ChatbotResponse response = chatbotService.handleChat(userId, request);
        return ApiResponse.success(response);
    }

    @PostMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<String>> streamChat(
            @AuthenticationPrincipal Long userId,
            @RequestBody @Valid ChatbotRequest request,
            @RequestHeader(value = "X-Chat-Trace-Id", required = false) String traceId) {

        if (traceId != null && !traceId.isBlank()) {
            log.info("[ChatbotStream] request accepted traceId={} userId={} purpose={} strategyId={}",
                    traceId, userId, request.getPurpose(), request.getStrategyId());
        }

        return chatbotService.handleStreamChat(userId, request, traceId);
    }
}
