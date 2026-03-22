package com.atm.domain.chatbot.controller;

import com.atm.domain.chatbot.dto.ChatbotRequest;
import com.atm.domain.chatbot.dto.ChatbotResponse;
import com.atm.domain.chatbot.service.ChatbotService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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

    @PostMapping(value = "/stream", produces = org.springframework.http.MediaType.TEXT_EVENT_STREAM_VALUE)
    public reactor.core.publisher.Flux<org.springframework.http.codec.ServerSentEvent<String>> streamChat(
            @AuthenticationPrincipal Long userId,
            @RequestBody @Valid ChatbotRequest request) {

        return chatbotService.handleStreamChat(userId, request);
    }
}
