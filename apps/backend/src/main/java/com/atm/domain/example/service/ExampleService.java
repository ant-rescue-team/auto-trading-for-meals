package com.atm.domain.example.service;

import com.atm.domain.example.dto.ExampleRequest;
import com.atm.domain.example.dto.ExampleResponse;
import com.atm.domain.example.entity.Example;
import com.atm.domain.example.exception.ExampleErrorCode;
import com.atm.domain.example.repository.ExampleRepository;
import com.atm.global.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ExampleService {

    private final ExampleRepository exampleRepository;

    @Transactional
    public ExampleResponse createExample(ExampleRequest request) {
        Example example = Example.builder()
                .name(request.getName())
                .description(request.getDescription())
                .status(request.getStatus())
                .build();
        return ExampleResponse.from(exampleRepository.save(example));
    }

    public List<ExampleResponse> getExamples() {
        return exampleRepository.findAll().stream()
                .map(ExampleResponse::from)
                .collect(Collectors.toList());
    }

    public ExampleResponse getExample(Long id) {
        Example example = exampleRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ExampleErrorCode.EXAMPLE_NOT_FOUND));
        return ExampleResponse.from(example);
    }

    @Transactional
    public ExampleResponse updateExample(Long id, ExampleRequest request) {
        Example example = exampleRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ExampleErrorCode.EXAMPLE_NOT_FOUND));
        example.update(request.getName(), request.getDescription(), request.getStatus());
        return ExampleResponse.from(example);
    }

    @Transactional
    public void deleteExample(Long id) {
        Example example = exampleRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ExampleErrorCode.EXAMPLE_NOT_FOUND));
        exampleRepository.delete(example);
    }
}
