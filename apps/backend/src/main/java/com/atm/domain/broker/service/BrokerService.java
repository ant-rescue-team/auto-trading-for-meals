package com.atm.domain.broker.service;

import com.atm.domain.broker.client.KisApiRateLimiter;
import com.atm.domain.broker.client.KisTrId;
import com.atm.domain.broker.dto.kis.*;
import com.atm.domain.broker.dto.request.BrokerKeyRegisterRequest;
import com.atm.domain.broker.dto.response.*;
import com.atm.domain.broker.entity.UserBrokerKey;
import com.atm.domain.broker.enums.TradingMode;
import com.atm.domain.broker.exception.BrokerErrorCode;
import com.atm.domain.broker.repository.UserBrokerKeyRepository;
import com.atm.domain.trading.service.LiveTradingBrokerDisconnectService;
import com.atm.global.exception.BusinessException;
import com.atm.integration.kis.dto.response.KisCurrentPriceResponse;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.redisson.api.RRateLimiter;
import org.redisson.api.RateIntervalUnit;
import org.redisson.api.RateType;
import org.redisson.api.RedissonClient;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BrokerService {

    // ── 토큰 캐시 ───────────────────────────────────────────────
    private record KisTokenInfo(
            String token,
            long expiryTimeMs
    ) {
    }
    private final Map<String, KisTokenInfo> tokenCache = new ConcurrentHashMap<>();

    private record HolidayOpenDayCache(
            LocalDate baseDate,
            boolean marketOpenDay
    ) {
    }
    private volatile HolidayOpenDayCache holidayOpenDayCache;

    // ── KIS API 컨텍스트 (메서드 간 공유 파싱 결과) ─────────────
    /**
     * KIS API 호출에 필요한 모든 파라미터를 담은 내부 컨텍스트.
     * {@link #buildContext(Long, TradingMode)} 에서 생성되며,
     * 계좌번호 파싱 / 호스트 추출 등 중복 로직을 한 곳에서 처리한다.
     */
    private record KisApiContext(
            String token,
            String appKey,
            String appSecret,
            String cano,     // 계좌번호 앞 8자리
            String prdtCd,   // 계좌상품코드 (기본 "01")
            String host,
            int    port
    ) {}

    private record KisAccountInfo(
            String normalizedAccountNo,
            String cano,
            String prdtCd
    ) {}

    /**
     * 주문 API 호출용 컨텍스트.
     * - 민감 정보(appKey/appSecret/token)는 DB 암호화 컬럼에서 복호화된 값이 담긴다.
     * - 호출자는 외부로 노출하지 않고 서버 내부에서만 사용해야 한다.
     */
    public record KisOrderContext(
            String baseUrl,
            String token,
            String appKey,
            String appSecret,
            String cano,
            String prdtCd
    ) {}

    // ── 상수 ───────────────────────────────────────────────────
    private static final String     KIS_TOKEN_PATH   = "/oauth2/tokenP";
    private static final String     KIS_HOLIDAY_PATH = "/uapi/domestic-stock/v1/quotations/chk-holiday";
    private static final String     KIS_CURRENT_PRICE_PATH = "/uapi/domestic-stock/v1/quotations/inquire-price";
    private static final String     KIS_CURRENT_PRICE_TR_ID = "FHKST01010100";
    private static final String     KIS_TOKEN_EXPIRED_MSG_CD = "EGW00123";
    private static final String     KIS_TOKEN_EXPIRED_MESSAGE = "기간이 만료된 token";
    private static final String     DEFAULT_BROKER   = "KIS";

    private static final String KIS_LIVE_BASE  = "https://openapi.koreainvestment.com:9443";
    private static final String KIS_PAPER_BASE = "https://openapivts.koreainvestment.com:29443";
    private static final String REDIS_QUOTE_KEY_PREFIX = "broker:quote:v1:";
    private static final String REDIS_QUOTE_LOCK_KEY_PREFIX = "broker:quote:lock:v1:";
    private static final String REDIS_BALANCE_KEY_PREFIX = "broker:balance:v1:";
    private static final String REDIS_BALANCE_LOCK_KEY_PREFIX = "broker:balance:lock:v1:";
    private static final String REDIS_TOKEN_LOCK_KEY_PREFIX = "broker:token:lock:v1:";
    private static final String REDIS_TOKEN_ISSUE_LIMIT_KEY_PREFIX = "broker:token:issue:limit:v1:";
    private static final long TOKEN_USABLE_BUFFER_MS = 300_000L;
    private static final long QUOTE_CACHE_TTL_MS = 3_000L;
    private static final long QUOTE_CACHE_JITTER_MS = 500L;
    private static final long QUOTE_LOCK_TTL_MS = 2_000L;
    private static final long QUOTE_LOCK_WAIT_MS = 300L;
    private static final long QUOTE_LOCK_RETRY_INTERVAL_MS = 40L;
    private static final long BALANCE_CACHE_TTL_MS = 2_000L;
    private static final long BALANCE_CACHE_JITTER_MS = 300L;
    private static final long BALANCE_LOCK_TTL_MS = 1_500L;
    private static final long BALANCE_LOCK_WAIT_MS = 400L;
    private static final long BALANCE_LOCK_RETRY_INTERVAL_MS = 40L;
    private static final long TOKEN_LOCK_TTL_MS = 3_000L;
    private static final long TOKEN_LOCK_WAIT_MS = 1_000L;
    private static final long TOKEN_LOCK_RETRY_INTERVAL_MS = 50L;
    private static final long TOKEN_ISSUE_LIMIT_PER_MINUTE = 1L;
    private static final DefaultRedisScript<Long> REDIS_UNLOCK_SCRIPT = createUnlockScript();

    private final UserBrokerKeyRepository userBrokerKeyRepository;
    private final RestClient              restClient;
    private final KisApiRateLimiter       rateLimiter;
    private final StringRedisTemplate     stringRedisTemplate;
    private final RedissonClient          redissonClient;
    private final EntityManager           entityManager;
    private final com.atm.domain.portfolio.service.PortfolioService portfolioService;
    private final com.atm.domain.portfolio.repository.PortfolioAccountRepository portfolioAccountRepository;
    private final LiveTradingBrokerDisconnectService liveTradingBrokerDisconnectService;


    private static final ZoneId KST_ZONE = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter CONNECTED_AT_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final DateTimeFormatter TOKEN_EXPIRES_AT_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final DateTimeFormatter BASS_DATE_FMT = DateTimeFormatter.BASIC_ISO_DATE;

    // ==========================================================
    // Public API
    // ==========================================================

    /** KIS API 키 검증 후 저장 (upsert). */
    @Transactional
    public void registerKey(Long userId, BrokerKeyRegisterRequest request) {
        TradingMode mode = request.tradingMode();
        KisAccountInfo accountInfo = parseAccountInfo(request.accountNumber());
        KisTokenInfo issuedToken = validateAndIssueKisToken(request.appKey(), request.appSecret(), mode);
        validateAccountByBalanceLookup(userId, request.appKey(), request.appSecret(), issuedToken.token(), accountInfo, mode);

        UserBrokerKey brokerKey = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .map(existing -> {
                    tokenCache.remove(existing.getAppKey());
                    existing.updateKeys(request.appKey(), request.appSecret(), accountInfo.normalizedAccountNo());
                    OffsetDateTime expiresAt = OffsetDateTime.ofInstant(
                            java.time.Instant.ofEpochMilli(issuedToken.expiryTimeMs()),
                            KST_ZONE
                    );
                    existing.updateTokenInfo(issuedToken.token(), expiresAt);
                    return existing;
                })
                .orElseGet(() -> UserBrokerKey.builder()
                        .userId(userId)
                        .broker(DEFAULT_BROKER)
                        .tradingMode(mode)
                        .appKey(request.appKey())
                        .appSecret(request.appSecret())
                        .accountNo(accountInfo.normalizedAccountNo())
                        .build());

        if (brokerKey.getTokenExpiresAt() == null) {
            OffsetDateTime expiresAt = OffsetDateTime.ofInstant(
                    java.time.Instant.ofEpochMilli(issuedToken.expiryTimeMs()),
                    KST_ZONE
            );
            brokerKey.updateTokenInfo(issuedToken.token(), expiresAt);
        }

        userBrokerKeyRepository.save(brokerKey);
        tokenCache.put(request.appKey(), issuedToken);
        log.info("Broker key registered for userId={}, mode={}, tokenExpiresAt={}",
                userId,
                mode,
                OffsetDateTime.ofInstant(java.time.Instant.ofEpochMilli(issuedToken.expiryTimeMs()), KST_ZONE));
    }

    /** KIS API 키 연동 해제 (삭제). */
    @Transactional
    public void deleteKey(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode;
        userBrokerKeyRepository.findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .ifPresentOrElse(
                        key -> {
                            liveTradingBrokerDisconnectService.stopActiveSessionByBrokerDisconnect(userId, mode.name());
                            tokenCache.remove(key.getAppKey());
                            userBrokerKeyRepository.delete(key);
                            log.info("Broker key deleted for userId={}, mode={}", userId, mode);
                        },
                        () -> { throw new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND); }
                );
    }

    @Transactional
    public void deleteKey(Long userId, String tradingMode) {
        deleteKey(userId, parseTradingMode(tradingMode));
    }

    /** 연동 상태 조회. */
    @Transactional
    public BrokerKeyStatusResponse getStatus(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode;
        return userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .map(key -> {
                    KisTokenInfo tokenInfo = resolveTokenInfoSafely(key, mode);
                    MarketStatusSnapshot marketStatus = resolveMarketStatus(userId, key, mode);
                    return new BrokerKeyStatusResponse(
                            true,
                            key.getUpdatedAt() != null
                                    ? key.getUpdatedAt().format(CONNECTED_AT_FMT)
                                    : LocalDateTime.now().format(CONNECTED_AT_FMT),
                            key.getAccountNo(),
                            tokenInfo != null ? "발급됨" : "미발급",
                            tokenInfo != null ? formatTokenExpiresAt(tokenInfo.expiryTimeMs()) : null,
                            marketStatus.marketOpen(),
                            marketStatus.marketStatus()
                    );
                })
                .orElseGet(() -> {
                    MarketStatusSnapshot marketStatus = resolveMarketStatus(userId, null, mode);
                    return new BrokerKeyStatusResponse(
                            false,
                            null,
                            null,
                            "미발급",
                            null,
                            marketStatus.marketOpen(),
                        marketStatus.marketStatus()
                    );
                });
    }

    @Transactional
    public BrokerKeyStatusResponse getStatus(Long userId, String tradingMode) {
        return getStatus(userId, parseTradingMode(tradingMode));
    }

    /**
     * 주문 API 호출에 필요한 인증/계좌 컨텍스트 조회.
     * 내부적으로 토큰 만료를 검사하고 필요 시 재발급/DB 갱신한다.
     */
    @Transactional
    public KisOrderContext getOrderContext(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode;
        KisApiContext ctx = buildContext(userId, mode);
        return new KisOrderContext(
                getBaseUrl(mode),
                ctx.token(),
                ctx.appKey(),
                ctx.appSecret(),
                ctx.cano(),
                ctx.prdtCd()
        );
    }

    @Transactional
    public KisOrderContext getOrderContext(Long userId, String tradingMode) {
        return getOrderContext(userId, parseTradingMode(tradingMode));
    }

    @Transactional
    public KisOrderContext refreshOrderContext(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode;
        UserBrokerKey key = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        String refreshedToken = forceRefreshKisToken(key, mode);
        KisAccountInfo accountInfo = parseAccountInfo(key.getAccountNo());

        return new KisOrderContext(
                getBaseUrl(mode),
                refreshedToken,
                key.getAppKey(),
                key.getAppSecret(),
                accountInfo.cano(),
                accountInfo.prdtCd()
        );
    }

    @Transactional
    public KisOrderContext refreshOrderContext(Long userId, String tradingMode) {
        return refreshOrderContext(userId, parseTradingMode(tradingMode));
    }

    /** 사용자별 KIS 호출 토큰 버킷을 소비한다. */
    public void acquireApiRatePermit(Long userId, TradingMode tradingMode) {
        rateLimiter.acquire(userId, tradingMode);
    }

    /** 문자열 모드용 오버로드. */
    public void acquireApiRatePermit(Long userId, String tradingMode) {
        acquireApiRatePermit(userId, parseTradingMode(tradingMode));
    }

    /** 하위호환용 오버로드 (mode 미지정 시 LIVE 기본값). */
    public void acquireApiRatePermit(Long userId) {
        acquireApiRatePermit(userId, TradingMode.LIVE);
    }

    /** 예수금(매수가능금액) 조회. */
    @Transactional
    public BrokerAccountBalanceResponse getAccountBalance(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode;
        String cacheKey = buildBalanceKey(userId, mode);
        String cachedBalance = readCachedBalance(cacheKey);
        if (cachedBalance != null) {
            return new BrokerAccountBalanceResponse(cachedBalance);
        }

        String trId = KisTrId.of(KisTrId.INQUIRE_PSBL_ORDER_PAPER, KisTrId.INQUIRE_PSBL_ORDER_LIVE, mode.name());
        try {
            String freshBalance = fetchOrderAvailableCashWithRetry(userId, mode, trId);
            if (freshBalance != null) {
                cacheBalance(cacheKey, freshBalance);
                return new BrokerAccountBalanceResponse(freshBalance);
            }
            String fallback = readCachedBalance(cacheKey);
            if (fallback != null) {
                return new BrokerAccountBalanceResponse(fallback);
            }
            return new BrokerAccountBalanceResponse("-");

        } catch (RestClientResponseException e) {
            String body = e.getResponseBodyAsString();
            if (body != null && body.contains("EGW00201")) {
                String fallback = readCachedBalance(cacheKey);
                if (fallback != null) {
                    log.warn("[BrokerBalance] per-second limit exceeded. using cached balance - userId={}, mode={}", userId, mode);
                    return new BrokerAccountBalanceResponse(fallback);
                }
                log.warn("[BrokerBalance] per-second limit exceeded and no cache - userId={}, mode={}, body={}",
                        userId, mode, body);
            } else {
                log.error("Failed to get account balance. KIS API Response: {}", body);
            }
            return new BrokerAccountBalanceResponse("-");
        } catch (Exception e) {
            log.error("Failed to get account balance. Exception: {}", e.getMessage(), e);
            String fallback = readCachedBalance(cacheKey);
            if (fallback != null) {
                return new BrokerAccountBalanceResponse(fallback);
            }
            return new BrokerAccountBalanceResponse("-");
        }
    }

    @Transactional
    public BrokerAccountBalanceResponse getAccountBalance(Long userId, String tradingMode) {
        return getAccountBalance(userId, parseTradingMode(tradingMode));
    }

    @Transactional
    public BrokerBalanceSummaryResponse getBalanceSummary(Long userId, TradingMode tradingMode) {
        TradingMode mode = tradingMode;
        KisApiContext ctx = buildContext(userId, mode);

        try {
            KisBalanceResponse balance = callInquireBalance(userId, ctx, mode);
            List<KisBalanceOutput2> output2 = balance.output2();

            if (output2 == null || output2.isEmpty()) {
                log.warn("[Dashboard] KIS inquire-balance output2 없음 - userId={}", userId);
                return getFallbackSummary(userId, mode);
            }

            KisBalanceOutput2 summary = output2.get(0);
            BigDecimal deposit = parseAsset(summary.depositAmount());
            BigDecimal stockValue = parseAsset(summary.stockEvalAmount());
            BigDecimal totalAsset = parseAsset(summary.totalEvalAmount());

            // 실시간 성과 지표 동기화
            com.atm.domain.portfolio.entity.PortfolioAccount account =
                    portfolioService.syncPortfolioPerformance(userId, mode.name(), deposit, stockValue, totalAsset);

            BigDecimal todayWinRate = portfolioService.calculateTodayWinRate(userId, mode.name());

            return new BrokerBalanceSummaryResponse(
                    nvl(summary.depositAmount()),
                    nvl(summary.stockEvalAmount()),
                    nvl(summary.totalEvalAmount()),
                    formatBigDecimal(account != null ? account.getTodayPnl() : null),
                    formatBigDecimal(account != null ? account.getTodayPnlRate() : null),
                    formatBigDecimal(account != null ? account.getCumulativeReturn() : null),
                    formatBigDecimal(account != null ? account.getMdd() : null),
                    formatBigDecimal(account != null ? account.getWinRate() : null),
                    formatBigDecimal(todayWinRate),
                    mode.name()
            );
        } catch (Exception e) {
            log.error("[Dashboard] KIS 요약 조회 실패 - DB 폴백 시도. userId={}, mode={}, error={}", userId, mode, e.getMessage());
            return getFallbackSummary(userId, mode);
        }
    }

    private BrokerBalanceSummaryResponse getFallbackSummary(Long userId, TradingMode mode) {
        return portfolioAccountRepository.findFirstByUser_IdAndTradingModeOrderByUpdatedAtDesc(userId, mode.name())
                .map(account -> {
                    BigDecimal todayWinRate = portfolioService.calculateTodayWinRate(userId, mode.name());
                    return new BrokerBalanceSummaryResponse(
                            formatBigDecimal(account.getDeposit()),
                            formatBigDecimal(account.getStockValue()),
                            formatBigDecimal(account.getTotalAsset()),
                            formatBigDecimal(account.getTodayPnl()),
                            formatBigDecimal(account.getTodayPnlRate()),
                            formatBigDecimal(account.getCumulativeReturn()),
                            formatBigDecimal(account.getMdd()),
                            formatBigDecimal(account.getWinRate()),
                            formatBigDecimal(todayWinRate),
                            mode.name()
                    );
                })
                .orElseGet(() -> new BrokerBalanceSummaryResponse("0", "0", "0", "0", "0", "0", "0", "0", "0", mode.name()));
    }

    @Transactional
    public BrokerBalanceSummaryResponse getBalanceSummary(Long userId, String tradingMode) {
        return getBalanceSummary(userId, parseTradingMode(tradingMode));
    }

    private String formatBigDecimal(BigDecimal val) {
        if (val == null) return "0";
        java.text.DecimalFormat df = new java.text.DecimalFormat("#,##0.##");
        return df.format(val);
    }




    private BigDecimal parseAsset(String raw) {
        if (raw == null) return BigDecimal.ZERO;
        String normalized = raw.replace(",", "").trim();
        if (normalized.isBlank() || "-".equals(normalized)) return BigDecimal.ZERO;
        try {
            return new BigDecimal(normalized).setScale(4, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return BigDecimal.ZERO;
        }
    }




    /**
     * 보유 종목 목록 조회.
     * KIS inquire-balance output1 기반. 보유수량 0인 항목은 제외한다.
     */
    @Transactional
    public List<BrokerHoldingResponse> getHoldings(Long userId, TradingMode tradingMode) {
        return getHoldingsInternal(userId, tradingMode, true);
    }

    /**
     * 강제청산 용 보유 종목 조회.
     * <p>
     * 주문 수량 확보가 목적이므로 종목별 현재가 재조회는 생략한다.
     * (초당 제한(EGW00201) 방지를 위해 output1 기준 값 사용)
     */
    @Transactional
    public List<BrokerHoldingResponse> getHoldingsForLiquidation(Long userId, TradingMode tradingMode) {
        return getHoldingsInternal(userId, tradingMode, false);
    }

    @Transactional
    public List<BrokerHoldingResponse> getHoldings(Long userId, String tradingMode) {
        return getHoldings(userId, parseTradingMode(tradingMode));
    }

    @Transactional
    public List<BrokerHoldingResponse> getHoldingsForLiquidation(Long userId, String tradingMode) {
        return getHoldingsForLiquidation(userId, parseTradingMode(tradingMode));
    }

    private List<BrokerHoldingResponse> getHoldingsInternal(
            Long userId,
            TradingMode tradingMode,
            boolean refreshCurrentPrice
    ) {
        TradingMode mode = tradingMode;
        KisApiContext ctx = buildContext(userId, mode);

        try {
            KisBalanceResponse balance = callInquireBalance(userId, ctx, mode);
            List<KisBalanceOutput1> output1 = balance.output1();

            if (output1 == null || output1.isEmpty()) return Collections.emptyList();

            return output1.stream()
                    .filter(item -> parseLong(item.holdingQty()) > 0)
                    .map(item -> {
                        long holdingQty = parseLong(item.holdingQty());
                        double avgBuyPrice = parseDouble(item.avgBuyPrice());
                        long fallbackCurrentPrice = parseLong(item.currentPrice());
                        // LIVE 모드라도 잔고 조회(output1) 현재가가 유효하면 재조회하지 않는다.
                        // 종목 수만큼 현재가 API를 추가 호출하면 모드 전환/대시보드 응답이 느려질 수 있다.
                        boolean shouldRefreshCurrentPrice =
                                refreshCurrentPrice
                                        && mode == TradingMode.LIVE
                                        && fallbackCurrentPrice <= 0L;
                        long currentPrice = shouldRefreshCurrentPrice
                                ? resolveCurrentPriceWithCache(
                                        userId,
                                        ctx,
                                        mode,
                                        nvl(item.symbolCode()),
                                        fallbackCurrentPrice
                                )
                                : fallbackCurrentPrice;
                        if (currentPrice <= 0L && avgBuyPrice > 0) {
                            currentPrice = Math.max(0L, Math.round(avgBuyPrice));
                        }
                        double pnlRate = avgBuyPrice > 0
                                ? (currentPrice - avgBuyPrice) / avgBuyPrice * 100.0
                                : parseDouble(item.pnlRate());
                        long evaluationAmount = currentPrice * holdingQty;

                        return new BrokerHoldingResponse(
                                item.symbolCode(),
                                item.symbolName(),
                                holdingQty,
                                avgBuyPrice,
                                currentPrice,
                                pnlRate,
                                evaluationAmount
                        );
                    })
                    .toList();

        } catch (Exception e) {
            log.error("[Holdings] KIS inquire-balance 호출 실패 - userId={}: {}", userId, e.getMessage(), e);
            return Collections.emptyList();
        }
    }

    /**
     * 최근 거래 내역 조회.
     * KIS inquire-daily-ccld output1 기반. 미체결(수량 0) 항목은 제외한다.
     *
     * @param fromDate 조회 시작일 (null 이면 오늘 기준 30일 전)
     */
    @Transactional
    public List<BrokerTradeResponse> getTrades(Long userId, TradingMode tradingMode, LocalDate fromDate) {
        TradingMode mode = tradingMode;
        KisApiContext ctx = buildContext(userId, mode);
        String trId = KisTrId.of(KisTrId.INQUIRE_CCLD_PAPER, KisTrId.INQUIRE_CCLD_LIVE, mode.name());

        LocalDate endDate   = LocalDate.now();
        LocalDate startDate = fromDate != null ? fromDate : endDate.minusDays(30);
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyyMMdd");
        final String startStr = startDate.format(fmt);
        final String endStr   = endDate.format(fmt);

        int maxRateLimitRetries = 2;
        for (int attempt = 0; attempt <= maxRateLimitRetries; attempt++) {
            try {
                rateLimiter.acquire(userId, mode);
                KisCcldResponse resp = restClient.get()
                        .uri(uriBuilder -> uriBuilder
                                .scheme("https").host(ctx.host()).port(ctx.port())
                                .path("/uapi/domestic-stock/v1/trading/inquire-daily-ccld")
                                .queryParam("CANO",             ctx.cano())
                                .queryParam("ACNT_PRDT_CD",     ctx.prdtCd())
                                .queryParam("INQR_STRT_DT",     startStr)
                                .queryParam("INQR_END_DT",      endStr)
                                .queryParam("SLL_BUY_DVSN_CD",  "00")   // 00=전체
                                .queryParam("INQR_DVSN",        "00")   // 00=역순
                                .queryParam("PDNO",             "")
                                .queryParam("CCLD_DVSN",        "01")   // 01=체결만
                                .queryParam("ORD_GNO_BRNO",     "")
                                .queryParam("ODNO",             "")
                                .queryParam("INQR_DVSN_3",      "00")
                                .queryParam("INQR_DVSN_1",      "")
                                .queryParam("CTX_AREA_FK100",   "")
                                .queryParam("CTX_AREA_NK100",   "")
                                .build())
                        .header("authorization", "Bearer " + ctx.token())
                        .header("appkey",    ctx.appKey())
                        .header("appsecret", ctx.appSecret())
                        .header("tr_id",     trId)
                        .retrieve()
                        .body(KisCcldResponse.class);

                if (resp == null || resp.output1() == null) return Collections.emptyList();

                return resp.output1().stream()
                        .filter(item -> parseLong(item.quantity()) > 0)
                        .map(item -> {
                            String rawDate = nvl(item.orderDate());
                            String rawTime = nvl(item.orderTime());
                            String formattedDate = rawDate.length() == 8
                                    ? rawDate.substring(0, 4) + "-" + rawDate.substring(4, 6) + "-" + rawDate.substring(6)
                                    : rawDate;
                            String formattedTime = rawTime.length() == 6
                                    ? rawTime.substring(0, 2) + ":" + rawTime.substring(2, 4) + ":" + rawTime.substring(4)
                                    : rawTime;

                            String side    = "01".equals(item.sideCode()) ? "SELL" : "BUY";
                            long   qty     = parseLong(item.quantity());
                            long   price   = parseLong(item.price());
                            long   amount  = parseLong(item.amount());

                            Double pnlRate = null;
                            if ("SELL".equals(side)) {
                                double avgBuy = parseDouble(item.avgBuyPrice());
                                if (avgBuy > 0) pnlRate = (price - avgBuy) / avgBuy * 100.0;
                            }

                            return new BrokerTradeResponse(
                                    formattedDate, formattedTime,
                                    nvl(item.orderNo()),
                                    nvl(item.symbolCode()),
                                    nvl(item.symbolName()),
                                    side, qty, price, amount, pnlRate
                            );
                        })
                        .toList();

            } catch (Exception e) {
                // 초당 호출 제한 → 1초 대기 후 재시도
                if (isPerSecondLimitExceeded(e) && attempt < maxRateLimitRetries) {
                    log.warn("[Trades] KIS rate limit exceeded (attempt {}/{}). Retrying after 1s - userId={}",
                            attempt + 1, maxRateLimitRetries, userId);
                    try { Thread.sleep(1000); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
                    continue;
                }
                log.error("[Trades] KIS inquire-daily-ccld 호출 실패 - userId={}: {}", userId, e.getMessage(), e);
                return Collections.emptyList();
            }
        }
        return Collections.emptyList();
    }

    @Transactional
    public List<BrokerTradeResponse> getTrades(Long userId, String tradingMode, LocalDate fromDate) {
        return getTrades(userId, parseTradingMode(tradingMode), fromDate);
    }

    // ==========================================================
    // Private helpers
    // ==========================================================

    /**
     * 계좌 파싱 / 호스트 추출 / 토큰 조회를 한 번에 처리.
     * {@code getHoldings}, {@code getBalanceSummary}, {@code getTrades}, {@code getAccountBalance}
     * 모두 이 메서드로 공통 컨텍스트를 생성한다.
     */
    private KisApiContext buildContext(Long userId, TradingMode mode) {
        UserBrokerKey key = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        String token     = getKisToken(key, mode);
        KisAccountInfo accountInfo = parseAccountInfo(key.getAccountNo());
        String baseUrl   = getBaseUrl(mode);
        String host      = baseUrl.replace("https://", "").split(":")[0];
        int    port      = Integer.parseInt(baseUrl.split(":")[2]);

        return new KisApiContext(token, key.getAppKey(), key.getAppSecret(), accountInfo.cano(), accountInfo.prdtCd(), host, port);
    }

    /**
     * KIS inquire-balance 호출 공통 메서드.
     * {@link #getBalanceSummary} (output2 사용)와 {@link #getHoldings} (output1 사용) 가 공유한다.
     */
    private KisBalanceResponse callInquireBalance(Long userId, KisApiContext ctx, TradingMode mode) {
        return callInquireBalance(userId, ctx, mode, false);
    }

    private KisBalanceResponse callInquireBalance(Long userId, KisApiContext ctx, TradingMode mode, boolean retriedAfterRefresh) {
        String trId = KisTrId.of(KisTrId.INQUIRE_BALANCE_PAPER, KisTrId.INQUIRE_BALANCE_LIVE, mode.name());

        int maxRateLimitRetries = 2;
        for (int attempt = 0; attempt <= maxRateLimitRetries; attempt++) {
            try {
                KisBalanceResponse resp = requestInquireBalance(userId, ctx, trId, mode);
                return resp != null ? resp : new KisBalanceResponse(Collections.emptyList(), Collections.emptyList());
            } catch (RestClientResponseException e) {
                // 토큰 만료 → 갱신 후 재시도
                if (!retriedAfterRefresh && isTokenExpiredError(e)) {
                    log.warn("[BrokerBalance] token expired on inquire-balance. refreshing token and retrying - userId={}, mode={}",
                            userId, mode);
                    KisApiContext refreshedCtx = buildContextWithForcedTokenRefresh(userId, mode);
                    return callInquireBalance(userId, refreshedCtx, mode, true);
                }
                // 초당 호출 제한 → 1초 대기 후 재시도
                if (isPerSecondLimitExceeded(e) && attempt < maxRateLimitRetries) {
                    log.warn("[BrokerBalance] KIS rate limit exceeded (attempt {}/{}). Retrying after 1s - userId={}, mode={}",
                            attempt + 1, maxRateLimitRetries, userId, mode);
                    try { Thread.sleep(1000); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
                    continue;
                }
                throw e;
            }
        }
        return new KisBalanceResponse(Collections.emptyList(), Collections.emptyList());
    }

    private KisBalanceResponse requestInquireBalance(Long userId, KisApiContext ctx, String trId, TradingMode mode) {
        rateLimiter.acquire(userId, mode);

        return restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .scheme("https").host(ctx.host()).port(ctx.port())
                        .path("/uapi/domestic-stock/v1/trading/inquire-balance")
                        .queryParam("CANO",               ctx.cano())
                        .queryParam("ACNT_PRDT_CD",       ctx.prdtCd())
                        .queryParam("AFHR_FLPR_YN",       "N")
                        .queryParam("OFL_YN",             "")
                        .queryParam("INQR_DVSN",          "02")
                        .queryParam("UNPR_DVSN",          "01")
                        .queryParam("FUND_STTL_ICLD_YN",  "N")
                        .queryParam("FNCG_AMT_AUTO_RDPT_YN", "N")
                        .queryParam("PRCS_DVSN",          "00")
                        .queryParam("CTX_AREA_FK100",     "")
                        .queryParam("CTX_AREA_NK100",     "")
                        .build())
                .header("authorization", "Bearer " + ctx.token())
                .header("appkey",    ctx.appKey())
                .header("appsecret", ctx.appSecret())
                .header("tr_id",     trId)
                .retrieve()
                .body(KisBalanceResponse.class);
    }

    private KisPsblOrderResponse requestInquirePsblOrder(Long userId, KisApiContext ctx, String trId, TradingMode mode) {
        rateLimiter.acquire(userId, mode);

        return restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .scheme("https").host(ctx.host()).port(ctx.port())
                        .path("/uapi/domestic-stock/v1/trading/inquire-psbl-order")
                        .queryParam("CANO",             ctx.cano())
                        .queryParam("ACNT_PRDT_CD",     ctx.prdtCd())
                        .queryParam("PDNO",             "")
                        .queryParam("ORD_UNPR",         "")
                        .queryParam("ORD_DVSN",         "00")
                        .queryParam("CMA_EVLU_AMT_ICLD_YN", "N")
                        .queryParam("OVRS_ICLD_YN",     "N")
                        .build())
                .header("authorization", "Bearer " + ctx.token())
                .header("appkey",    ctx.appKey())
                .header("appsecret", ctx.appSecret())
                .header("tr_id",     trId)
                .retrieve()
                .body(KisPsblOrderResponse.class);
    }

    private KisApiContext buildContextWithForcedTokenRefresh(Long userId, TradingMode mode) {
        UserBrokerKey key = userBrokerKeyRepository
                .findByUserIdAndBrokerAndTradingMode(userId, DEFAULT_BROKER, mode)
                .orElseThrow(() -> new BusinessException(BrokerErrorCode.BROKER_KEY_NOT_FOUND));

        String refreshedToken = forceRefreshKisToken(key, mode);
        KisAccountInfo accountInfo = parseAccountInfo(key.getAccountNo());
        String baseUrl = getBaseUrl(mode);
        String host = baseUrl.replace("https://", "").split(":")[0];
        int port = Integer.parseInt(baseUrl.split(":")[2]);

        return new KisApiContext(
                refreshedToken,
                key.getAppKey(),
                key.getAppSecret(),
                accountInfo.cano(),
                accountInfo.prdtCd(),
                host,
                port
        );
    }

    private void validateAccountByBalanceLookup(
            Long userId,
            String appKey,
            String appSecret,
            String accessToken,
            KisAccountInfo accountInfo,
            TradingMode mode
    ) {
        String trId = KisTrId.of(KisTrId.INQUIRE_PSBL_ORDER_PAPER, KisTrId.INQUIRE_PSBL_ORDER_LIVE, mode.name());
        String baseUrl = getBaseUrl(mode);
        String host = baseUrl.replace("https://", "").split(":")[0];
        int port = Integer.parseInt(baseUrl.split(":")[2]);
        KisApiContext ctx = new KisApiContext(
                accessToken,
                appKey,
                appSecret,
                accountInfo.cano(),
                accountInfo.prdtCd(),
                host,
                port
        );

        try {
            KisPsblOrderResponse response = requestInquirePsblOrder(userId, ctx, trId, mode);
            String validatedCash = extractOrderAvailableCash(response, userId, mode);
            if (validatedCash == null) {
                throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
            }
            log.info("[BrokerRegister] account validation success - userId={}, mode={}, accountNo={}",
                    userId, mode, accountInfo.normalizedAccountNo());
        } catch (BusinessException e) {
            throw e;
        } catch (RestClientResponseException e) {
            log.warn("[BrokerRegister] account validation failed - userId={}, mode={}, accountNo={}, body={}",
                    userId, mode, accountInfo.normalizedAccountNo(), e.getResponseBodyAsString());
            throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
        } catch (Exception e) {
            log.warn("[BrokerRegister] account validation failed - userId={}, mode={}, accountNo={}, message={}",
                    userId, mode, accountInfo.normalizedAccountNo(), e.getMessage());
            throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
        }
    }

    private boolean isTokenExpiredError(RestClientResponseException e) {
        if (e == null) {
            return false;
        }
        String body = e.getResponseBodyAsString();
        if (body == null || body.isBlank()) {
            return false;
        }
        return body.contains(KIS_TOKEN_EXPIRED_MSG_CD) || body.contains(KIS_TOKEN_EXPIRED_MESSAGE);
    }

    private boolean isPerSecondLimitExceeded(Exception exception) {
        if (!(exception instanceof RestClientResponseException restException)) {
            return false;
        }
        String body = restException.getResponseBodyAsString();
        return body != null && body.contains("EGW00201");
    }

    private String fetchOrderAvailableCashWithRetry(Long userId, TradingMode mode, String trId) {
        KisApiContext ctx = buildContext(userId, mode);
        try {
            KisPsblOrderResponse response = requestInquirePsblOrder(userId, ctx, trId, mode);
            return extractOrderAvailableCash(response, userId, mode);
        } catch (RestClientResponseException e) {
            if (!isTokenExpiredError(e)) {
                throw e;
            }
            log.warn("[BrokerBalance] token expired on inquire-psbl-order. refreshing token and retrying - userId={}, mode={}",
                    userId, mode);
            KisApiContext refreshedCtx = buildContextWithForcedTokenRefresh(userId, mode);
            KisPsblOrderResponse retryResponse = requestInquirePsblOrder(userId, refreshedCtx, trId, mode);
            return extractOrderAvailableCash(retryResponse, userId, mode);
        }
    }

    private String extractOrderAvailableCash(KisPsblOrderResponse response, Long userId, TradingMode mode) {
        if (response == null) {
            return null;
        }

        if (response.rtCd() != null && !"0".equals(response.rtCd())) {
            String msgCd = response.msgCd();
            if ("EGW00201".equalsIgnoreCase(msgCd)) {
                log.warn("[BrokerBalance] KIS per-second limit exceeded - userId={}, mode={}, msgCd={}, msg={}",
                        userId, mode, msgCd, response.msg1());
            } else {
                log.warn("[BrokerBalance] KIS inquire-psbl-order failed - userId={}, mode={}, rtCd={}, msgCd={}, msg={}",
                        userId, mode, response.rtCd(), msgCd, response.msg1());
            }
            return null;
        }

        if (response.output() == null) {
            return null;
        }

        return normalizeCashValue(response.output().orderAvailableCash());
    }

    private String normalizeCashValue(String rawCash) {
        if (rawCash == null || rawCash.isBlank()) {
            return null;
        }
        String digits = rawCash.replaceAll("[^0-9-]", "");
        if (digits.isBlank()) {
            return null;
        }
        try {
            long parsed = Long.parseLong(digits);
            return parsed >= 0 ? String.valueOf(parsed) : null;
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private KisAccountInfo parseAccountInfo(String rawAccountNo) {
        if (rawAccountNo == null || rawAccountNo.isBlank()) {
            throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
        }

        String compact = rawAccountNo.trim().replaceAll("\\s+", "");
        String cano;
        String prdtCd;

        if (compact.contains("-")) {
            String[] parts = compact.split("-", 2);
            cano = parts[0].replaceAll("\\D", "");
            prdtCd = parts.length > 1 ? parts[1].replaceAll("\\D", "") : "";
        } else {
            String digits = compact.replaceAll("\\D", "");
            if (digits.length() == 8) {
                cano = digits;
                prdtCd = "01";
            } else if (digits.length() == 10) {
                cano = digits.substring(0, 8);
                prdtCd = digits.substring(8, 10);
            } else {
                throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
            }
        }

        if (cano.length() != 8) {
            throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
        }
        if (prdtCd.isBlank()) {
            prdtCd = "01";
        } else if (prdtCd.length() == 1) {
            prdtCd = "0" + prdtCd;
        } else if (prdtCd.length() != 2) {
            throw new BusinessException(BrokerErrorCode.KIS_ACCOUNT_VALIDATION_FAILED);
        }

        return new KisAccountInfo(cano + "-" + prdtCd, cano, prdtCd);
    }

    private long resolveCurrentPriceWithCache(
            Long userId,
            KisApiContext ctx,
            TradingMode mode,
            String symbolCode,
            long fallbackPrice
    ) {
        try {
            String normalized = normalizeSymbol(symbolCode);
            if (normalized == null) {
                return fallbackPrice;
            }

            String quoteKey = buildQuoteKey(normalized);
            String cachedPrice = stringRedisTemplate.opsForValue().get(quoteKey);
            if (cachedPrice != null && !cachedPrice.isBlank()) {
                long parsed = parseLong(cachedPrice);
                if (parsed > 0) {
                    return parsed;
                }
            }

            String lockKey = buildQuoteLockKey(normalized);
            String lockValue = UUID.randomUUID().toString();
            if (acquireRedisLock(lockKey, lockValue, QUOTE_LOCK_TTL_MS)) {
                try {
                    String doubleChecked = stringRedisTemplate.opsForValue().get(quoteKey);
                    if (doubleChecked != null && !doubleChecked.isBlank()) {
                        long parsed = parseLong(doubleChecked);
                        if (parsed > 0) {
                            return parsed;
                        }
                    }

                    Long fetched = fetchCurrentPriceFromKis(userId, ctx, mode, normalized);
                    if (fetched != null && fetched > 0) {
                        long ttlMs = QUOTE_CACHE_TTL_MS + ThreadLocalRandom.current().nextLong(QUOTE_CACHE_JITTER_MS + 1);
                        stringRedisTemplate.opsForValue().set(quoteKey, String.valueOf(fetched), ttlMs, TimeUnit.MILLISECONDS);
                        return fetched;
                    }
                } finally {
                    releaseRedisLock(lockKey, lockValue);
                }
            } else {
                long deadline = System.currentTimeMillis() + QUOTE_LOCK_WAIT_MS;
                while (System.currentTimeMillis() < deadline) {
                    sleepQuietly(QUOTE_LOCK_RETRY_INTERVAL_MS);
                    String waited = stringRedisTemplate.opsForValue().get(quoteKey);
                    if (waited != null && !waited.isBlank()) {
                        long parsed = parseLong(waited);
                        if (parsed > 0) {
                            return parsed;
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.warn("[BrokerQuote] cache read-through failed - symbol={}, message={}", symbolCode, e.getMessage());
        }

        return fallbackPrice;
    }

    private Long fetchCurrentPriceFromKis(Long userId, KisApiContext ctx, TradingMode mode, String symbolCode) {
        try {
            rateLimiter.acquire(userId, mode);
            KisCurrentPriceResponse response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host(ctx.host())
                            .port(ctx.port())
                            .path(KIS_CURRENT_PRICE_PATH)
                            .queryParam("FID_COND_MRKT_DIV_CODE", "J")
                            .queryParam("FID_INPUT_ISCD", symbolCode)
                            .build())
                    .header("authorization", "Bearer " + ctx.token())
                    .header("appkey", ctx.appKey())
                    .header("appsecret", ctx.appSecret())
                    .header("tr_id", KIS_CURRENT_PRICE_TR_ID)
                    .retrieve()
                    .body(KisCurrentPriceResponse.class);

            if (response == null || response.getOutput() == null) {
                return null;
            }
            if (response.getRt_cd() != null && !"0".equals(response.getRt_cd())) {
                String msgCd = response.getMsg_cd();
                if ("EGW00201".equalsIgnoreCase(msgCd)) {
                    log.debug("[BrokerQuote] KIS current price limited - symbol={}, msgCd={}, msg={}",
                            symbolCode, msgCd, response.getMsg1());
                } else {
                    log.warn("[BrokerQuote] KIS current price failed - symbol={}, msgCd={}, msg={}",
                            symbolCode, msgCd, response.getMsg1());
                }
                return null;
            }
            long price = parseLong(response.getOutput().getStckPrpr());
            return price > 0 ? price : null;
        } catch (Exception e) {
            if (isPerSecondLimitExceeded(e)) {
                log.debug("[BrokerQuote] current price limited - symbol={}", symbolCode);
                return null;
            }
            log.warn("[BrokerQuote] current price fetch failed - symbol={}, message={}",
                    symbolCode, e.getMessage());
            return null;
        }
    }

    private String buildQuoteKey(String symbolCode) {
        return REDIS_QUOTE_KEY_PREFIX + symbolCode;
    }

    private String buildQuoteLockKey(String symbolCode) {
        return REDIS_QUOTE_LOCK_KEY_PREFIX + symbolCode;
    }

    private String buildBalanceKey(Long userId, TradingMode tradingMode) {
        return REDIS_BALANCE_KEY_PREFIX + userId + ":" + tradingMode;
    }

    private String buildBalanceLockKey(Long userId, TradingMode tradingMode) {
        return REDIS_BALANCE_LOCK_KEY_PREFIX + userId + ":" + tradingMode;
    }

    private String buildTokenLockKey(Long userId, TradingMode tradingMode) {
        return REDIS_TOKEN_LOCK_KEY_PREFIX + userId + ":" + tradingMode;
    }

    private String normalizeSymbol(String symbolCode) {
        if (symbolCode == null) {
            return null;
        }
        String normalized = symbolCode.trim().toUpperCase();
        return normalized.isEmpty() ? null : normalized;
    }

    private String readCachedBalance(String cacheKey) {
        try {
            String cached = stringRedisTemplate.opsForValue().get(cacheKey);
            if (cached == null || cached.isBlank()) {
                return null;
            }
            return cached;
        } catch (Exception e) {
            log.warn("[BrokerBalance] cache read failed - key={}, message={}", cacheKey, e.getMessage());
            return null;
        }
    }

    private void cacheBalance(String cacheKey, String balance) {
        try {
            long ttlMs = BALANCE_CACHE_TTL_MS + ThreadLocalRandom.current().nextLong(BALANCE_CACHE_JITTER_MS + 1);
            stringRedisTemplate.opsForValue().set(cacheKey, balance, ttlMs, TimeUnit.MILLISECONDS);
        } catch (Exception e) {
            log.warn("[BrokerBalance] cache write failed - key={}, message={}", cacheKey, e.getMessage());
        }
    }

    /** KIS OAuth 토큰 조회 (메모리 → DB → 재발급). */
    private String getKisToken(UserBrokerKey brokerKey, TradingMode tradingMode) {
        String appKey = brokerKey.getAppKey();

        KisTokenInfo inMemory = tokenCache.get(appKey);
        if (isTokenUsable(inMemory)) {
            return inMemory.token();
        }

        KisTokenInfo inDb = toTokenInfo(brokerKey.getAccessToken(), brokerKey.getTokenExpiresAt());
        if (isTokenUsable(inDb)) {
            tokenCache.put(appKey, inDb);
            return inDb.token();
        }

        KisTokenInfo refreshed = refreshTokenWithLock(brokerKey, tradingMode, false);
        tokenCache.put(appKey, refreshed);
        return refreshed.token();
    }

    private String forceRefreshKisToken(UserBrokerKey brokerKey, TradingMode tradingMode) {
        tokenCache.remove(brokerKey.getAppKey());
        KisTokenInfo refreshed = refreshTokenWithLock(brokerKey, tradingMode, true);
        tokenCache.put(brokerKey.getAppKey(), refreshed);
        return refreshed.token();
    }

    private KisTokenInfo refreshTokenWithLock(UserBrokerKey brokerKey, TradingMode tradingMode, boolean forceRefresh) {
        String originalToken = brokerKey.getAccessToken();
        String lockKey = buildTokenLockKey(brokerKey.getUserId(), tradingMode);
        long deadline = System.currentTimeMillis() + TOKEN_LOCK_WAIT_MS;

        while (System.currentTimeMillis() < deadline) {
            String lockValue = UUID.randomUUID().toString();
            if (acquireRedisLock(lockKey, lockValue, TOKEN_LOCK_TTL_MS)) {
                try {
                    KisTokenInfo reloaded = reloadTokenInfoFromDb(brokerKey);
                    if (shouldReuseReloadedToken(reloaded, forceRefresh, originalToken)) {
                        return reloaded;
                    }
                    return refreshTokenAndPersist(brokerKey, tradingMode);
                } finally {
                    releaseRedisLock(lockKey, lockValue);
                }
            }

            KisTokenInfo reloaded = reloadTokenInfoFromDb(brokerKey);
            if (shouldReuseReloadedToken(reloaded, forceRefresh, originalToken)) {
                return reloaded;
            }
            sleepQuietly(TOKEN_LOCK_RETRY_INTERVAL_MS);
        }

        log.warn("[BrokerToken] lock wait timeout - userId={}, mode={}, forceRefresh={}. Refreshing without lock.",
                brokerKey.getUserId(), tradingMode, forceRefresh);
        return refreshTokenAndPersist(brokerKey, tradingMode);
    }

    private boolean shouldReuseReloadedToken(KisTokenInfo reloaded, boolean forceRefresh, String originalToken) {
        if (!isTokenUsable(reloaded)) {
            return false;
        }
        if (!forceRefresh) {
            return true;
        }
        if (reloaded == null) {
            return false;
        }
        String reloadedToken = reloaded.token();
        return reloadedToken != null && !reloadedToken.equals(originalToken);
    }

    private KisTokenInfo refreshTokenAndPersist(UserBrokerKey brokerKey, TradingMode tradingMode) {
        KisTokenResponse resp = requestKisToken(brokerKey.getAppKey(), brokerKey.getAppSecret());
        long expiryMs = calculateExpiryMs(resp);
        OffsetDateTime expiresAt = OffsetDateTime.ofInstant(java.time.Instant.ofEpochMilli(expiryMs), KST_ZONE);
        brokerKey.updateTokenInfo(resp.accessToken(), expiresAt);
        userBrokerKeyRepository.save(brokerKey);
        log.info("KIS token refreshed and saved - userId={}, mode={}, expiresAt={}",
                brokerKey.getUserId(), tradingMode, expiresAt);
        return new KisTokenInfo(resp.accessToken(), expiryMs);
    }

    /** KIS OAuth 토큰 발급 원호출 (항상 실전 도메인). */
    private KisTokenResponse requestKisToken(String appKey, String appSecret) {
        acquireTokenIssuePermit(appKey);

        KisTokenResponse resp = restClient.post()
                .uri(KIS_LIVE_BASE + KIS_TOKEN_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "grant_type", "client_credentials",
                        "appkey", appKey,
                        "appsecret", appSecret
                ))
                .retrieve()
                .body(KisTokenResponse.class);

        if (resp == null || resp.accessToken() == null) {
            throw new RuntimeException("KIS 토큰 발급 실패: 응답이 비어 있습니다");
        }
        return resp;
    }

    private void acquireTokenIssuePermit(String appKey) {
        String limiterKey = REDIS_TOKEN_ISSUE_LIMIT_KEY_PREFIX + appKey;
        try {
            RRateLimiter limiter = redissonClient.getRateLimiter(limiterKey);
            limiter.trySetRate(RateType.OVERALL, TOKEN_ISSUE_LIMIT_PER_MINUTE, 1, RateIntervalUnit.MINUTES);
            boolean allowed = limiter.tryAcquire(1);
            if (!allowed) {
                throw new BusinessException(BrokerErrorCode.KIS_TOKEN_ISSUE_RATE_LIMITED);
            }
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("[BrokerToken] redisson token issue limiter failed - message={}", e.getMessage(), e);
            throw new BusinessException(BrokerErrorCode.KIS_TOKEN_ISSUE_RATE_LIMITED);
        }
    }

    private long calculateExpiryMs(KisTokenResponse tokenResponse) {
        return System.currentTimeMillis()
                + (tokenResponse.expiresIn() != null ? tokenResponse.expiresIn() * 1_000 : 86_400_000L);
    }

    private boolean isTokenUsable(KisTokenInfo tokenInfo) {
        return tokenInfo != null && System.currentTimeMillis() < tokenInfo.expiryTimeMs() - TOKEN_USABLE_BUFFER_MS;
    }

    private KisTokenInfo toTokenInfo(String token, OffsetDateTime expiresAt) {
        if (token == null || token.isBlank() || expiresAt == null) {
            return null;
        }
        long expiryMs = expiresAt.toInstant().toEpochMilli();
        return new KisTokenInfo(token, expiryMs);
    }

    private KisTokenInfo reloadTokenInfoFromDb(UserBrokerKey brokerKey) {
        try {
            if (!entityManager.contains(brokerKey)) {
                brokerKey = entityManager.merge(brokerKey);
            }
            entityManager.refresh(brokerKey);
            KisTokenInfo tokenInfo = toTokenInfo(brokerKey.getAccessToken(), brokerKey.getTokenExpiresAt());
            if (isTokenUsable(tokenInfo)) {
                tokenCache.put(brokerKey.getAppKey(), tokenInfo);
            }
            return tokenInfo;
        } catch (Exception e) {
            log.warn("[BrokerToken] failed to reload token info from DB - userId={}, message={}",
                    brokerKey.getUserId(), e.getMessage());
            return null;
        }
    }

    private boolean acquireRedisLock(String lockKey, String lockValue, long ttlMs) {
        try {
            Boolean locked = stringRedisTemplate.opsForValue().setIfAbsent(lockKey, lockValue, ttlMs, TimeUnit.MILLISECONDS);
            return Boolean.TRUE.equals(locked);
        } catch (Exception e) {
            log.warn("[BrokerLock] lock acquire failed - key={}, message={}", lockKey, e.getMessage());
            return false;
        }
    }

    private void releaseRedisLock(String lockKey, String lockValue) {
        try {
            stringRedisTemplate.execute(REDIS_UNLOCK_SCRIPT, List.of(lockKey), lockValue);
        } catch (Exception e) {
            log.warn("[BrokerLock] unlock failed - key={}, message={}", lockKey, e.getMessage());
        }
    }

    private static DefaultRedisScript<Long> createUnlockScript() {
        DefaultRedisScript<Long> script = new DefaultRedisScript<>();
        script.setResultType(Long.class);
        script.setScriptText("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end");
        return script;
    }

    private void sleepQuietly(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private KisTokenInfo validateAndIssueKisToken(String appKey, String appSecret, TradingMode tradingMode) {
        try {
            KisTokenResponse tokenResponse = requestKisToken(appKey, appSecret);
            long expiryMs = calculateExpiryMs(tokenResponse);
            log.info("KIS API key validation succeeded for mode: {}", tradingMode);
            return new KisTokenInfo(tokenResponse.accessToken(), expiryMs);
        } catch (org.springframework.web.client.RestClientResponseException e) {
            log.warn("KIS API key validation failed (Status {}): {}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new BusinessException(BrokerErrorCode.KIS_API_VALIDATION_FAILED);
        } catch (Exception e) {
            log.warn("KIS API key validation failed (Unknown): {}", e.getMessage());
            throw new BusinessException(BrokerErrorCode.KIS_API_VALIDATION_FAILED);
        }
    }

    private String getBaseUrl(TradingMode mode) {
        return mode == TradingMode.PAPER ? KIS_PAPER_BASE : KIS_LIVE_BASE;
    }

    private TradingMode parseTradingMode(String mode) {
        return TradingMode.from(mode);
    }

    private KisTokenInfo resolveTokenInfoSafely(UserBrokerKey brokerKey, TradingMode mode) {
        try {
            KisTokenInfo inMemory = tokenCache.get(brokerKey.getAppKey());
            if (isTokenUsable(inMemory)) {
                return inMemory;
            }

            KisTokenInfo inDb = toTokenInfo(brokerKey.getAccessToken(), brokerKey.getTokenExpiresAt());
            if (isTokenUsable(inDb)) {
                tokenCache.put(brokerKey.getAppKey(), inDb);
                return inDb;
            }

            getKisToken(brokerKey, mode);
            return tokenCache.get(brokerKey.getAppKey());
        } catch (Exception e) {
            log.warn("[BrokerStatus] token info resolve failed - mode={}, message={}", mode, e.getMessage());
            return null;
        }
    }

    private String formatTokenExpiresAt(long expiryTimeMs) {
        return java.time.Instant.ofEpochMilli(expiryTimeMs)
                .atZone(KST_ZONE)
                .format(TOKEN_EXPIRES_AT_FMT) + " KST";
    }

    private MarketStatusSnapshot resolveMarketStatus(Long userId, UserBrokerKey brokerKey, TradingMode mode) {
        ZonedDateTime now = ZonedDateTime.now(KST_ZONE);
        boolean openDay = resolveOpenDay(userId, brokerKey, mode, now.toLocalDate(), now.getDayOfWeek());
        LocalTime currentTime = now.toLocalTime();
        LocalTime marketOpenTime = LocalTime.of(9, 0);
        LocalTime marketCloseTime = LocalTime.of(15, 30);

        boolean isOpenHours = !currentTime.isBefore(marketOpenTime) && !currentTime.isAfter(marketCloseTime);
        boolean marketOpen = openDay && isOpenHours;

        return new MarketStatusSnapshot(marketOpen, marketOpen ? "개장 중" : "휴장");
    }

    private boolean resolveOpenDay(
            Long userId,
            UserBrokerKey brokerKey,
            TradingMode mode,
            LocalDate baseDate,
            DayOfWeek dayOfWeek
    ) {
        Boolean openDayFromApi = resolveOpenDayFromHolidayApi(userId, brokerKey, mode, baseDate);
        if (openDayFromApi != null) {
            return openDayFromApi;
        }
        boolean isWeekend = dayOfWeek == DayOfWeek.SATURDAY || dayOfWeek == DayOfWeek.SUNDAY;
        return !isWeekend;
    }

    private synchronized Boolean resolveOpenDayFromHolidayApi(
            Long userId,
            UserBrokerKey brokerKey,
            TradingMode mode,
            LocalDate baseDate
    ) {
        if (mode == TradingMode.PAPER) {
            return null;
        }
        HolidayOpenDayCache cached = holidayOpenDayCache;
        if (cached != null && cached.baseDate().equals(baseDate)) {
            return cached.marketOpenDay();
        }
        if (brokerKey == null) {
            return null;
        }

        try {
            String token = getKisToken(brokerKey, mode);
            rateLimiter.acquire(userId, mode);
            KisHolidayResponse response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host("openapi.koreainvestment.com")
                            .port(9443)
                            .path(KIS_HOLIDAY_PATH)
                            .queryParam("BASS_DT", baseDate.format(BASS_DATE_FMT))
                            .queryParam("CTX_AREA_NK", "")
                    .queryParam("CTX_AREA_FK", "")
                    .build())
                    .header("authorization", "Bearer " + token)
                    .header("appkey", brokerKey.getAppKey())
                    .header("appsecret", brokerKey.getAppSecret())
                    .header("tr_id", KisTrId.CHECK_HOLIDAY_LIVE.getValue())
                    .header("custtype", "P")
                    .retrieve()
                    .body(KisHolidayResponse.class);

            Boolean openDay = extractOpenDay(response, baseDate);
            if (openDay != null) {
                holidayOpenDayCache = new HolidayOpenDayCache(baseDate, openDay);
            }
            return openDay;
        } catch (Exception e) {
            log.warn("[BrokerStatus] chk-holiday 호출 실패 - date={}, mode={}, message={}",
                    baseDate, mode, e.getMessage());
            return null;
        }
    }

    private Boolean extractOpenDay(KisHolidayResponse response, LocalDate baseDate) {
        if (response == null || response.output() == null || response.output().isEmpty()) {
            return null;
        }
        if (response.rtCd() != null && !"0".equals(response.rtCd())) {
            log.warn("[BrokerStatus] chk-holiday 비정상 응답 - rtCd={}, msgCd={}, msg={}",
                    response.rtCd(), response.msgCd(), response.msg1());
            return null;
        }

        String targetDate = baseDate.format(BASS_DATE_FMT);
        KisHolidayOutput target = response.output().stream()
                .filter(item -> targetDate.equals(item.baseDate()))
                .findFirst()
                .orElse(response.output().get(0));
        String openYn = target.marketOpenYn();
        if (openYn == null || openYn.isBlank()) {
            return null;
        }
        return "Y".equalsIgnoreCase(openYn.trim());
    }

    private record MarketStatusSnapshot(
            boolean marketOpen,
            String marketStatus
    ) {
    }

    // ── 숫자 파싱 헬퍼 ────────────────────────────────────────

    private static long parseLong(String value) {
        if (value == null || value.isBlank()) return 0L;
        try { return (long) Double.parseDouble(value.trim()); }
        catch (NumberFormatException e) { return 0L; }
    }

    private static double parseDouble(String value) {
        if (value == null || value.isBlank()) return 0.0;
        try { return Double.parseDouble(value.trim()); }
        catch (NumberFormatException e) { return 0.0; }
    }

    /** null-safe 문자열 변환 (KIS 응답 필드가 null일 경우 빈 문자열 반환). */
    private static String nvl(String value) {
        return value != null ? value : "";
    }
}
