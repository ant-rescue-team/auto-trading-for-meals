package com.atm.domain.example.controller;

import com.atm.domain.example.dto.ExampleRequest;
import com.atm.domain.example.dto.ExampleResponse;
import com.atm.domain.example.service.ExampleService;
import com.atm.global.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/examples")
@RequiredArgsConstructor
public class ExampleController {

    private final ExampleService exampleService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ExampleResponse> createExample(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody ExampleRequest request) {

        // 예시: 받아온 userId를 서비스에 넘겨주거나 로깅하는 용도
        System.out.println("요청한 유저 ID: " + userId);

        return ApiResponse.success(exampleService.createExample(request));
    }

    @GetMapping
    public ApiResponse<List<ExampleResponse>> getExamples() {
        return ApiResponse.success(exampleService.getExamples());
    }

    @GetMapping("/{id}")
    public ApiResponse<ExampleResponse> getExample(@PathVariable Long id) {
        return ApiResponse.success(exampleService.getExample(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<ExampleResponse> updateExample(
            @PathVariable Long id,
            @Valid @RequestBody ExampleRequest request) {
        return ApiResponse.success(exampleService.updateExample(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteExample(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long id) {

        // 권한 확인 등에 userId 활용 가능
        exampleService.deleteExample(id);
        return ApiResponse.success();
    }
}
