package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.QSymbol;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
@RequiredArgsConstructor
public class SymbolRepositoryCustomImpl implements SymbolRepositoryCustom {

    private final JPAQueryFactory jpaQueryFactory;

    @Override
    public Page<Symbol> searchSymbols(String keyword, Market market, Pageable pageable) {
        QSymbol symbol = QSymbol.symbol;

        BooleanBuilder builder = new BooleanBuilder();

        // 활성 종목만 검색
        builder.and(symbol.isActive.isTrue());

        // 종목명 또는 종목코드로 검색
        builder.and(
                symbol.name.containsIgnoreCase(keyword)
                        .or(symbol.code.containsIgnoreCase(keyword)));

        // market 필터 (선택값)
        if (market != null) {
            builder.and(symbol.market.eq(market));
        }

        // 전체 카운트 조회
        Long count = jpaQueryFactory
                .select(symbol.count())
                .from(symbol)
                .where(builder)
                .fetchOne();
        long total = (count != null) ? count : 0L;

        // 페이징 적용 후 결과 조회
        List<Symbol> results = jpaQueryFactory
                .selectFrom(symbol)
                .where(builder)
                .orderBy(symbol.name.asc())
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        return new PageImpl<>(results, pageable, total);
    }
}
