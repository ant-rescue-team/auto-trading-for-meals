package com.atm.domain.strategy.service;

import com.atm.domain.strategy.dto.StrategyBacktestOverviewResponse;
import com.atm.domain.strategy.dto.StrategyBacktestReturnsResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class StrategyBacktestQueryService {

    public StrategyBacktestOverviewResponse getOverview(String backtestId) {
        // TODO: backtestId 기준 실제 결과 조회로 교체
        return StrategyBacktestOverviewResponse.builder()
                .summary(StrategyBacktestOverviewResponse.Summary.builder()
                        .dailyAvgReturn(3.30)
                        .totalReturn(30.56)
                        .cagr(37.88)
                        .mdd(8.89)
                        .principal(50_000_000L)
                        .profit(15_844_957L)
                        .totalAsset(65_844_957L)
                        .build())
                .stocks(List.of(
                        StrategyBacktestOverviewResponse.StockItem.builder()
                                .code("041910")
                                .name("폴라리스AI파마")
                                .build(),
                        StrategyBacktestOverviewResponse.StockItem.builder()
                                .code("310200")
                                .name("애니플러스")
                                .build(),
                        StrategyBacktestOverviewResponse.StockItem.builder()
                                .code("049960")
                                .name("쎌바이오텍")
                                .build()
                ))
                .build();
    }

    public StrategyBacktestReturnsResponse getReturns(String backtestId, LocalDate from, LocalDate to) {
        // TODO: backtestId/기간 기준 실제 시계열 조회로 교체
        List<StrategyBacktestReturnsResponse.ReturnItem> raw = List.of(
                StrategyBacktestReturnsResponse.ReturnItem.builder()
                        .date("2025-03-28")
                        .asset(50_000_000L)
                        .rt(0.0)
                        .dayRt(0.0)
                        .market1(-1.88)
                        .market2(-1.94)
                        .build(),
                StrategyBacktestReturnsResponse.ReturnItem.builder()
                        .date("2025-03-31")
                        .asset(49_880_809L)
                        .rt(-0.24)
                        .dayRt(-0.24)
                        .market1(null)
                        .market2(null)
                        .build()
        );

        List<StrategyBacktestReturnsResponse.ReturnItem> filtered = raw.stream()
                .filter(item -> isWithin(item.getDate(), from, to))
                .toList();

        return StrategyBacktestReturnsResponse.builder()
                .returns(filtered)
                .build();
    }

    private boolean isWithin(String dateText, LocalDate from, LocalDate to) {
        LocalDate date = LocalDate.parse(dateText);
        if (from != null && date.isBefore(from)) {
            return false;
        }
        if (to != null && date.isAfter(to)) {
            return false;
        }
        return true;
    }
}
