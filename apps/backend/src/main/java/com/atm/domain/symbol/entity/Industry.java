package com.atm.domain.symbol.entity;

import com.atm.global.entity.BaseTimeEntity;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "industries", uniqueConstraints = {
        @UniqueConstraint(name = "uk_industries_parent_name", columnNames = {"parent_id", "name"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Industry extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Industry parent;

    @OneToMany(mappedBy = "parent")
    private List<Industry> children = new ArrayList<>();

    @Column(name = "name", nullable = false, columnDefinition = "TEXT")
    private String name;

    @Column(name = "code", length = 40)
    private String code;

    @Builder
    public Industry(Industry parent, String name, String code) {
        this.parent = parent;
        this.name = name;
        this.code = code;
    }
}
