package com.atm.domain.chatbot.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ChatbotRequest {

    @NotBlank(message = "목적(purpose)은 필수입니다.")
    private String purpose; // "START" or "TALK"

    private String message; // START 에서는 null 가능

    private String strategyId;

    private String strategyContext;

}
