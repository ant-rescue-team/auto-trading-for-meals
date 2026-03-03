package com.atm.domain.example.dto;

import com.atm.domain.example.entity.Example;
import com.atm.domain.example.enums.ExampleStatus;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
public class ExampleResponse {

    private Long id;
    private String name;
    private String description;
    private ExampleStatus status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @Builder
    public ExampleResponse(Long id, String name, String description, ExampleStatus status, LocalDateTime createdAt,
            LocalDateTime updatedAt) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.status = status;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public static ExampleResponse from(Example example) {
        return ExampleResponse.builder()
                .id(example.getId())
                .name(example.getName())
                .description(example.getDescription())
                .status(example.getStatus())
                .createdAt(example.getCreatedAt())
                .updatedAt(example.getUpdatedAt())
                .build();
    }
}
