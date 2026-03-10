package com.atm.domain.marketdata.service;

import com.atm.domain.marketdata.dto.response.InvestmentIndicatorResponse;
import com.atm.domain.marketdata.dto.response.InvestmentIndicatorYearDto;
import com.atm.domain.marketdata.entity.FundamentalSnapshotDaily;
import com.atm.domain.marketdata.entity.FundamentalsAnnual;
import com.atm.domain.marketdata.entity.SymbolQuoteLast;
import com.atm.domain.marketdata.repository.FundamentalSnapshotDailyRepository;
import com.atm.domain.marketdata.repository.FundamentalsAnnualRepository;
import com.atm.domain.marketdata.repository.SymbolQuoteLastRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class InvestmentIndicatorService {

    @Value("${app.investment-indicator.start-year:2020}")
    private int startYear;

    @Value("${app.investment-indicator.end-year:2025}")
    private int endYear;

    @Value("${app.investment-indicator.estimate-year:2026}")
    private int estimateYear;

    @Value("${app.investment-indicator.regression-years:3}")
    private int regressionYears;

    private final FundamentalsAnnualRepository fundamentalsAnnualRepository;
    private final SymbolQuoteLastRepository symbolQuoteLastRepository;
    private final FundamentalSnapshotDailyRepository snapshotDailyRepository;

    @Transactional(readOnly = true)
    public InvestmentIndicatorResponse getInvestmentIndicators(Long symbolId) {
        log.info("[InvestmentIndicator] symbolId={} 투자지표 조회 시작", symbolId);

        // 1) DB에서 2020~2025 연간 재무지표 조회
        log.info("[InvestmentIndicator] step1: fundamentals_annual 조회 중...");
        List<FundamentalsAnnual> annuals = fundamentalsAnnualRepository
                .findBySymbolIdAndYearRange(symbolId, startYear, endYear);
        log.info("[InvestmentIndicator] step1: {}건 조회됨", annuals.size());

        Map<Integer, FundamentalsAnnual> annualMap = annuals.stream()
                .collect(Collectors.toMap(
                        a -> a.getId().getFiscalYear(),
                        a -> a,
                        (a, b) -> b));

        // 2) 과거 연도별 Valuation 스냅샷 조회 (연말 마지막 거래일)
        // 테이블이 비어있거나 오류 시 빈 Map으로 처리 (non-blocking)
        log.info("[InvestmentIndicator] step2: fundamental_snapshots_daily 조회 중...");
        Map<Integer, FundamentalSnapshotDaily> snapshotMap = new HashMap<>();
        try {
            List<FundamentalSnapshotDaily> snapshots = snapshotDailyRepository
                    .findYearEndSnapshots(symbolId, startYear, endYear);
            snapshotMap = snapshots.stream()
                    .collect(Collectors.toMap(
                            s -> s.getId().getTradeDate().getYear(),
                            s -> s,
                            (a, b) -> b));
            log.info("[InvestmentIndicator] step2: {}건 조회됨", snapshots.size());
        } catch (Exception e) {
            log.warn("[InvestmentIndicator] step2: 스냅샷 조회 실패 (무시하고 계속) - {}", e.getMessage());
        }

        // 3) 현재 시세 조회 (2026 추정 Valuation 계산용)
        log.info("[InvestmentIndicator] step3: symbol_quote_last 조회 중...");
        SymbolQuoteLast quote = symbolQuoteLastRepository.findById(symbolId).orElse(null);
        log.info("[InvestmentIndicator] step3: quote={}", quote != null ? "있음" : "없음");

        // 4) 과거 연도 DTO 생성
        List<InvestmentIndicatorYearDto> yearDtos = new ArrayList<>();
        for (int year = startYear; year <= endYear; year++) {
            yearDtos.add(buildHistoricalYear(year, annualMap.get(year), snapshotMap.get(year)));
        }

        // 5) 2026 추정치 DTO 생성
        yearDtos.add(buildEstimateYear(annualMap, quote));

        log.info("[InvestmentIndicator] symbolId={} 조회 완료 ({}개 연도)", symbolId, yearDtos.size());
        return new InvestmentIndicatorResponse(yearDtos);
    }

    // ──────────────────────────────────────────────
    // 과거 연도 DTO 조립
    // ──────────────────────────────────────────────
    private InvestmentIndicatorYearDto buildHistoricalYear(int year,
            FundamentalsAnnual annual,
            FundamentalSnapshotDaily snapshot) {
        InvestmentIndicatorYearDto.InvestmentIndicatorYearDtoBuilder builder = InvestmentIndicatorYearDto.builder()
                .fiscalYear(year)
                .isEstimate(false);

        if (annual != null) {
            builder.eps(annual.getEps())
                    .bps(annual.getBps())
                    .cps(annual.getCps())
                    .sps(annual.getSps())
                    .dps(annual.getDps())
                    .dividendYieldPct(annual.getDividendYieldPct())
                    .payoutRatioPct(annual.getPayoutRatioPct());
        }

        if (snapshot != null) {
            builder.per(snapshot.getPerTtm())
                    .pbr(snapshot.getPbr())
                    .pcr(snapshot.getPcrTtm())
                    .psr(snapshot.getPsrTtm())
                    .evEbitda(snapshot.getEvEbitdaTtm());
        }

        return builder.build();
    }

    // ──────────────────────────────────────────────
    // 2026 추정치 DTO 조립
    // ──────────────────────────────────────────────
    private InvestmentIndicatorYearDto buildEstimateYear(Map<Integer, FundamentalsAnnual> annualMap,
            SymbolQuoteLast quote) {
        // 선형 회귀로 Per-Share 추정
        BigDecimal estEps = estimateByRegression(annualMap, FundamentalsAnnual::getEps);
        BigDecimal estBps = estimateByRegression(annualMap, FundamentalsAnnual::getBps);
        BigDecimal estCps = estimateByRegression(annualMap, FundamentalsAnnual::getCps);
        BigDecimal estSps = estimateByRegression(annualMap, FundamentalsAnnual::getSps);
        BigDecimal estDps = estimateByRegression(annualMap, FundamentalsAnnual::getDps);

        // EBITDA 관련 추정
        BigDecimal estOperatingIncome = estimateByRegression(annualMap, FundamentalsAnnual::getOperatingIncome);
        BigDecimal estDA = estimateByRegression(annualMap, FundamentalsAnnual::getDepreciationAmortization);
        BigDecimal estNetDebt = estimateByRegression(annualMap, FundamentalsAnnual::getNetDebt);

        // Valuation 계산 (현재가 기반)
        BigDecimal currentPrice = (quote != null) ? quote.getLast() : null;
        BigDecimal marketCap = (quote != null) ? quote.getMarketCap() : null;

        BigDecimal estPer = safeDiv(currentPrice, estEps);
        BigDecimal estPbr = safeDiv(currentPrice, estBps);
        BigDecimal estPcr = safeDiv(currentPrice, estCps);
        BigDecimal estPsr = safeDiv(currentPrice, estSps);
        BigDecimal estEvEbitda = calcEvEbitda(marketCap, estNetDebt, estOperatingIncome, estDA);

        // Dividend 계산
        BigDecimal estDividendYield = safeDivPercent(estDps, currentPrice);
        BigDecimal estPayoutRatio = safeDivPercent(estDps, estEps);

        return InvestmentIndicatorYearDto.builder()
                .fiscalYear(estimateYear)
                .isEstimate(true)
                .eps(estEps)
                .bps(estBps)
                .cps(estCps)
                .sps(estSps)
                .per(estPer)
                .pbr(estPbr)
                .pcr(estPcr)
                .psr(estPsr)
                .evEbitda(estEvEbitda)
                .dps(estDps)
                .dividendYieldPct(estDividendYield)
                .payoutRatioPct(estPayoutRatio)
                .build();
    }

    // ──────────────────────────────────────────────
    // 선형 회귀 추정 (최근 3개년 데이터 사용)
    // y = a + b*x 에서 x=estimateYear 대입
    // ──────────────────────────────────────────────
    private BigDecimal estimateByRegression(Map<Integer, FundamentalsAnnual> annualMap,
            java.util.function.Function<FundamentalsAnnual, BigDecimal> getter) {
        // 최근연도부터 역순으로 유효 데이터 수집 (최대 regressionYears개)
        List<double[]> points = new ArrayList<>();
        for (int year = endYear; year >= startYear && points.size() < regressionYears; year--) {
            FundamentalsAnnual annual = annualMap.get(year);
            if (annual != null) {
                BigDecimal val = getter.apply(annual);
                if (val != null) {
                    points.add(new double[] { year, val.doubleValue() });
                }
            }
        }

        if (points.isEmpty()) {
            return null;
        }

        // 데이터가 1개뿐이면 그 값 그대로
        if (points.size() == 1) {
            return BigDecimal.valueOf(points.get(0)[1]).setScale(4, RoundingMode.HALF_UP);
        }

        // 선형 회귀: y = a + b*x
        int n = points.size();
        double sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for (double[] p : points) {
            sumX += p[0];
            sumY += p[1];
            sumXY += p[0] * p[1];
            sumX2 += p[0] * p[0];
        }

        double denominator = n * sumX2 - sumX * sumX;
        if (Math.abs(denominator) < 1e-10) {
            // 모든 x가 같은 경우 (거의 발생 안 함) → 평균값 사용
            return BigDecimal.valueOf(sumY / n).setScale(4, RoundingMode.HALF_UP);
        }

        double b = (n * sumXY - sumX * sumY) / denominator;
        double a = (sumY - b * sumX) / n;

        double estimated = a + b * estimateYear;
        return BigDecimal.valueOf(estimated).setScale(4, RoundingMode.HALF_UP);
    }

    // ──────────────────────────────────────────────
    // 유틸 메서드
    // ──────────────────────────────────────────────
    private BigDecimal safeDiv(BigDecimal numerator, BigDecimal denominator) {
        if (numerator == null || denominator == null
                || denominator.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return numerator.divide(denominator, 4, RoundingMode.HALF_UP);
    }

    private BigDecimal safeDivPercent(BigDecimal numerator, BigDecimal denominator) {
        if (numerator == null || denominator == null
                || denominator.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return numerator.multiply(BigDecimal.valueOf(100))
                .divide(denominator, 3, RoundingMode.HALF_UP);
    }

    private BigDecimal calcEvEbitda(BigDecimal marketCap, BigDecimal netDebt,
            BigDecimal operatingIncome, BigDecimal da) {
        if (marketCap == null || operatingIncome == null) {
            return null;
        }
        BigDecimal ev = marketCap;
        if (netDebt != null) {
            ev = ev.add(netDebt);
        }
        BigDecimal ebitda = operatingIncome;
        if (da != null) {
            ebitda = ebitda.add(da);
        }
        if (ebitda.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return ev.divide(ebitda, 4, RoundingMode.HALF_UP);
    }
}
