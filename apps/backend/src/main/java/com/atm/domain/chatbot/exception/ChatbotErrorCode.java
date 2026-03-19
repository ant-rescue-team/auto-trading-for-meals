package com.atm.domain.chatbot.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum ChatbotErrorCode implements ErrorCode {

    CHATBOT_API_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "CB-001", "AI 챗봇 서비스 연결 중 오류가 발생했습니다."),
    INVALID_PURPOSE_TYPE(HttpStatus.BAD_REQUEST, "CB-002", "지원하지 않는 purpose 타입입니다. 'start' 또는 'talk'를 사용해주세요."),
    STRATEGY_NOT_FOUND(HttpStatus.NOT_FOUND, "CB-003", "해당 전략을 찾을 수 없습니다."),
    UNAUTHORIZED_USER(HttpStatus.UNAUTHORIZED, "CB-004", "인증된 사용자 정보를 찾을 수 없습니다."),
    MISSING_MESSAGE(HttpStatus.BAD_REQUEST, "CB-005", "대화 메시지가 누락되었습니다."),
    INVALID_STRATEGY_CONTEXT(HttpStatus.BAD_REQUEST, "CB-006", "전략 맥락(Context) 데이터 형식이 올바르지 않습니다.");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
