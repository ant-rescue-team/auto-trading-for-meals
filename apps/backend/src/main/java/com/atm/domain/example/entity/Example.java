package com.atm.domain.example.entity;

import com.atm.domain.example.enums.ExampleStatus;
import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "examples")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Example extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExampleStatus status;

    @Builder
    public Example(String name, String description, ExampleStatus status) {
        this.name = name;
        this.description = description;
        this.status = status;
    }

    public void update(String name, String description, ExampleStatus status) {
        this.name = name;
        this.description = description;
        this.status = status;
    }
}
