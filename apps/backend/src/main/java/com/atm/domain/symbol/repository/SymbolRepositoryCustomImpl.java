package com.atm.domain.symbol.repository;

import com.atm.domain.symbol.entity.QSymbol;
import com.atm.domain.symbol.entity.Symbol;
import com.atm.domain.symbol.enums.Market;
import com.atm.domain.symbol.enums.UniverseFilter;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.dsl.NumberExpression;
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
    public Page<Symbol> searchSymbols(
            String keyword,
            Market market,
            List<UniverseFilter> universeFilters,
            String sectorMajor,
            Pageable pageable) {
        QSymbol symbol = QSymbol.symbol;
        String trimmedKeyword = keyword == null ? "" : keyword.trim();
        String normalizedSectorMajor = sectorMajor == null ? "" : sectorMajor.trim().toUpperCase();
        BooleanBuilder builder = new BooleanBuilder();

        // 활성 종목만 검색
        builder.and(symbol.isActive.isTrue());

        // 종목명 또는 종목코드 검색 (선택값)
        if (!trimmedKeyword.isBlank()) {
            builder.and(
                    symbol.name.containsIgnoreCase(trimmedKeyword)
                            .or(symbol.code.containsIgnoreCase(trimmedKeyword)));
        }

        // market 필터 (선택값)
        if (market != null) {
            builder.and(symbol.market.eq(market));
        }
        appendUniverseFilter(builder, symbol, universeFilters);

        // 대분류 필터 (선택값)
        if (!normalizedSectorMajor.isBlank()) {
            builder.and(symbol.sectorMajor.eq(normalizedSectorMajor));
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

    @Override
    public List<SectorMajorStat> findSectorMajorStats(Market market, List<UniverseFilter> universeFilters) {
        QSymbol symbol = QSymbol.symbol;
        NumberExpression<Long> countExpr = symbol.id.count();

        BooleanBuilder builder = new BooleanBuilder();
        builder.and(symbol.isActive.isTrue());
        builder.and(symbol.sectorMajor.isNotNull());
        builder.and(symbol.sectorMajor.ne(""));

        if (market != null) {
            builder.and(symbol.market.eq(market));
        }
        appendUniverseFilter(builder, symbol, universeFilters);

        List<Tuple> rows = jpaQueryFactory
                .select(symbol.sectorMajor, countExpr)
                .from(symbol)
                .where(builder)
                .groupBy(symbol.sectorMajor)
                .orderBy(countExpr.desc(), symbol.sectorMajor.asc())
                .fetch();

        return rows.stream()
                .map(row -> new SectorMajorStat(row.get(symbol.sectorMajor), row.get(countExpr)))
                .toList();
    }

    @Override
    public List<SectorMinorStat> findSectorMinorStats(Market market, List<UniverseFilter> universeFilters) {
        QSymbol symbol = QSymbol.symbol;
        NumberExpression<Long> countExpr = symbol.id.count();

        BooleanBuilder builder = new BooleanBuilder();
        builder.and(symbol.isActive.isTrue());
        builder.and(symbol.sectorMajor.isNotNull());
        builder.and(symbol.sectorMajor.ne(""));
        builder.and(symbol.sectorMinor.isNotNull());
        builder.and(symbol.sectorMinor.ne(""));

        if (market != null) {
            builder.and(symbol.market.eq(market));
        }
        appendUniverseFilter(builder, symbol, universeFilters);

        List<Tuple> rows = jpaQueryFactory
                .select(symbol.sectorMajor, symbol.sectorMinor, countExpr)
                .from(symbol)
                .where(builder)
                .groupBy(symbol.sectorMajor, symbol.sectorMinor)
                .orderBy(countExpr.desc(), symbol.sectorMajor.asc(), symbol.sectorMinor.asc())
                .fetch();

        return rows.stream()
                .map(row -> new SectorMinorStat(
                        row.get(symbol.sectorMajor),
                        row.get(symbol.sectorMinor),
                        row.get(countExpr)))
                .toList();
    }

    private void appendUniverseFilter(BooleanBuilder builder, QSymbol symbol, List<UniverseFilter> universeFilters) {
        if (universeFilters == null || universeFilters.isEmpty()) {
            return;
        }

        BooleanBuilder universeBuilder = new BooleanBuilder();
        for (UniverseFilter universeFilter : universeFilters) {
            switch (universeFilter) {
                case KOSPI -> universeBuilder.or(symbol.market.eq(Market.KOSPI));
                case KOSDAQ -> universeBuilder.or(symbol.market.eq(Market.KOSDAQ));
                case KOSPI200 -> universeBuilder.or(symbol.isKospi200.isTrue());
                case KRX300 -> universeBuilder.or(symbol.isKrx300.isTrue());
            }
        }

        if (universeBuilder.hasValue()) {
            builder.and(universeBuilder);
        }
    }
}
