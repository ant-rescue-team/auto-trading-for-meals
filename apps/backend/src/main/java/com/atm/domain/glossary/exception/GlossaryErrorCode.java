package com.atm.domain.glossary.exception;

import com.atm.global.exception.ErrorCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
public enum GlossaryErrorCode implements ErrorCode {

    GLOSSARY_NOT_FOUND(HttpStatus.NOT_FOUND, "GLOSSARY-001", "Glossary term not found");

    private final HttpStatus status;
    private final String code;
    private final String message;
}
