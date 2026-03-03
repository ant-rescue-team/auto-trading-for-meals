package com.atm.domain.example.dto;

import com.atm.domain.example.enums.ExampleStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class ExampleRequest {

    @NotBlank(message = "이름은 필수 입력 값입니다.")
    private String name;

    @NotBlank(message = "설명은 필수 입력 값입니다.")
    private String description;

    @NotNull(message = "상태는 필수 입력 값입니다.")
    private ExampleStatus status;

}
