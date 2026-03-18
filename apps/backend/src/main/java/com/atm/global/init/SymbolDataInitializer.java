package com.atm.global.init;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.core.io.support.ResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Seeds core tables when they are empty at application startup.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SymbolDataInitializer implements ApplicationRunner {

    private static final String SEED_FILE_PATTERN = "classpath:db/seed/%s*.sql";
    private static final SeedSpec INDUSTRY_SEED_SPEC = new SeedSpec("industries", "industries");
    private static final SeedSpec SYMBOL_SEED_SPEC = new SeedSpec("symbols", "symbols");
    private static final List<SeedSpec> POST_SYMBOL_SEED_SPECS = List.of(
            new SeedSpec("fundamentals_annual", "fundamentals_annual"),
            new SeedSpec("fundamentals_half", "fundamentals_half")
    );
    private static final String LINK_SYMBOL_INDUSTRY_BY_CODE_SQL = """
            UPDATE symbols s
            SET industry_id = i.id
            FROM industries i
            WHERE s.industry_code IS NOT NULL
              AND TRIM(s.industry_code) <> ''
              AND i.code = TRIM(s.industry_code)
              AND (s.industry_id IS DISTINCT FROM i.id);
            """;
    private static final String BACKFILL_SYMBOL_INDUSTRY_CODE_FROM_NAME_SQL = """
            UPDATE symbols s
            SET industry_code = i.code
            FROM (
                SELECT TRIM(name) AS industry_name, MIN(code) AS code
                FROM industries
                WHERE code IS NOT NULL
                  AND TRIM(code) <> ''
                GROUP BY TRIM(name)
                HAVING COUNT(*) = 1
            ) i
            WHERE i.industry_name = TRIM(s.industry)
              AND (s.industry_code IS NULL OR TRIM(s.industry_code) = '')
              AND s.industry IS NOT NULL
              AND TRIM(s.industry) <> ''
              AND LOWER(TRIM(s.industry)) <> 'nan';
            """;
    private static final String SYNC_SECTOR_MAJOR_FROM_SECTOR_SQL = """
            UPDATE symbols
            SET sector_major = CASE
                    WHEN sector ILIKE '%지주%'
                        THEN '지주사'
                    WHEN sector ILIKE '%반도체%'
                      OR sector ILIKE '%소프트웨어%'
                      OR sector ILIKE '%컴퓨터%'
                      OR sector ILIKE '%전자부품%'
                      OR sector ILIKE '%통신%'
                      OR sector ILIKE '%정보 서비스%'
                      OR sector ILIKE '%정보서비스%'
                      OR sector ILIKE '%인터넷%'
                      OR sector ILIKE '%영상%음향%통신%'
                        THEN 'IT'
                    WHEN sector ILIKE '%의약%'
                      OR sector ILIKE '%의료%'
                      OR sector ILIKE '%바이오%'
                      OR sector ILIKE '%제약%'
                        THEN '헬스케어'
                    WHEN sector ILIKE '%금융%'
                      OR sector ILIKE '%보험%'
                      OR sector ILIKE '%증권%'
                      OR sector ILIKE '%투자%'
                      OR sector ILIKE '%은행%'
                      OR sector ILIKE '%신탁%'
                      OR sector ILIKE '%여신%'
                        THEN '금융'
                    WHEN sector ILIKE '%건설%'
                      OR sector ILIKE '%부동산%'
                      OR sector ILIKE '%건물 건설%'
                      OR sector ILIKE '%건축%'
                        THEN '건설/부동산'
                    WHEN sector ILIKE '%에너지%'
                      OR sector ILIKE '%석유%'
                      OR sector ILIKE '%가스%'
                      OR sector ILIKE '%화학%'
                      OR sector ILIKE '%전지%'
                      OR sector ILIKE '%전기%'
                      OR sector ILIKE '%발전%'
                        THEN '에너지'
                    WHEN sector ILIKE '%식품%'
                      OR sector ILIKE '%음료%'
                      OR sector ILIKE '%유통%'
                      OR sector ILIKE '%소매%'
                      OR sector ILIKE '%도매%'
                      OR sector ILIKE '%담배%'
                      OR sector ILIKE '%의복%'
                      OR sector ILIKE '%섬유%'
                      OR sector ILIKE '%봉제%'
                      OR sector ILIKE '%가죽%'
                      OR sector ILIKE '%화장품%'
                        THEN '소비재'
                    WHEN sector ILIKE '%미디어%'
                      OR sector ILIKE '%엔터%'
                      OR sector ILIKE '%방송%'
                      OR sector ILIKE '%영화%'
                      OR sector ILIKE '%출판%'
                      OR sector ILIKE '%게임%'
                      OR sector ILIKE '%오락%'
                      OR sector ILIKE '%스포츠%'
                        THEN '미디어'
                    WHEN sector ILIKE '%운송%'
                      OR sector ILIKE '%물류%'
                      OR sector ILIKE '%항공%'
                      OR sector ILIKE '%해운%'
                      OR sector ILIKE '%해상%'
                      OR sector ILIKE '%육상%'
                      OR sector ILIKE '%창고%'
                        THEN '운송'
                    WHEN sector ILIKE '%제조%'
                      OR sector ILIKE '%철강%'
                      OR sector ILIKE '%금속%'
                      OR sector ILIKE '%기계%'
                      OR sector ILIKE '%자동차%'
                      OR sector ILIKE '%조선%'
                      OR sector ILIKE '%선박%'
                      OR sector ILIKE '%고무%'
                      OR sector ILIKE '%플라스틱%'
                      OR sector ILIKE '%종이%'
                      OR sector ILIKE '%목재%'
                      OR sector ILIKE '%비금속%'
                      OR sector ILIKE '%요업%'
                      OR sector ILIKE '%인쇄%'
                      OR sector ILIKE '%케이블%'
                        THEN '제조'
                    WHEN sector IS NOT NULL AND TRIM(sector) <> ''
                        THEN '서비스'
                    ELSE NULL
                END
            WHERE (
                    sector_major IS DISTINCT FROM CASE
                        WHEN sector ILIKE '%지주%'
                            THEN '지주사'
                        WHEN sector ILIKE '%반도체%'
                          OR sector ILIKE '%소프트웨어%'
                          OR sector ILIKE '%컴퓨터%'
                          OR sector ILIKE '%전자부품%'
                          OR sector ILIKE '%통신%'
                          OR sector ILIKE '%정보 서비스%'
                          OR sector ILIKE '%정보서비스%'
                          OR sector ILIKE '%인터넷%'
                          OR sector ILIKE '%영상%음향%통신%'
                            THEN 'IT'
                        WHEN sector ILIKE '%의약%'
                          OR sector ILIKE '%의료%'
                          OR sector ILIKE '%바이오%'
                          OR sector ILIKE '%제약%'
                            THEN '헬스케어'
                        WHEN sector ILIKE '%금융%'
                          OR sector ILIKE '%보험%'
                          OR sector ILIKE '%증권%'
                          OR sector ILIKE '%투자%'
                          OR sector ILIKE '%은행%'
                          OR sector ILIKE '%신탁%'
                          OR sector ILIKE '%여신%'
                            THEN '금융'
                        WHEN sector ILIKE '%건설%'
                          OR sector ILIKE '%부동산%'
                          OR sector ILIKE '%건물 건설%'
                          OR sector ILIKE '%건축%'
                            THEN '건설/부동산'
                        WHEN sector ILIKE '%에너지%'
                          OR sector ILIKE '%석유%'
                          OR sector ILIKE '%가스%'
                          OR sector ILIKE '%화학%'
                          OR sector ILIKE '%전지%'
                          OR sector ILIKE '%전기%'
                          OR sector ILIKE '%발전%'
                            THEN '에너지'
                        WHEN sector ILIKE '%식품%'
                          OR sector ILIKE '%음료%'
                          OR sector ILIKE '%유통%'
                          OR sector ILIKE '%소매%'
                          OR sector ILIKE '%도매%'
                          OR sector ILIKE '%담배%'
                          OR sector ILIKE '%의복%'
                          OR sector ILIKE '%섬유%'
                          OR sector ILIKE '%봉제%'
                          OR sector ILIKE '%가죽%'
                          OR sector ILIKE '%화장품%'
                            THEN '소비재'
                        WHEN sector ILIKE '%미디어%'
                          OR sector ILIKE '%엔터%'
                          OR sector ILIKE '%방송%'
                          OR sector ILIKE '%영화%'
                          OR sector ILIKE '%출판%'
                          OR sector ILIKE '%게임%'
                          OR sector ILIKE '%오락%'
                          OR sector ILIKE '%스포츠%'
                            THEN '미디어'
                        WHEN sector ILIKE '%운송%'
                          OR sector ILIKE '%물류%'
                          OR sector ILIKE '%항공%'
                          OR sector ILIKE '%해운%'
                          OR sector ILIKE '%해상%'
                          OR sector ILIKE '%육상%'
                          OR sector ILIKE '%창고%'
                            THEN '운송'
                        WHEN sector ILIKE '%제조%'
                          OR sector ILIKE '%철강%'
                          OR sector ILIKE '%금속%'
                          OR sector ILIKE '%기계%'
                          OR sector ILIKE '%자동차%'
                          OR sector ILIKE '%조선%'
                          OR sector ILIKE '%선박%'
                          OR sector ILIKE '%고무%'
                          OR sector ILIKE '%플라스틱%'
                          OR sector ILIKE '%종이%'
                          OR sector ILIKE '%목재%'
                          OR sector ILIKE '%비금속%'
                          OR sector ILIKE '%요업%'
                          OR sector ILIKE '%인쇄%'
                          OR sector ILIKE '%케이블%'
                            THEN '제조'
                        WHEN sector IS NOT NULL AND TRIM(sector) <> ''
                            THEN '서비스'
                        ELSE NULL
                    END
              );
            """;

    private final JdbcTemplate jdbcTemplate;
    private final ResourcePatternResolver resourcePatternResolver = new PathMatchingResourcePatternResolver();

    @Override
    public void run(ApplicationArguments args) {
        seedIfTableEmpty(INDUSTRY_SEED_SPEC);
        seedIfTableEmpty(SYMBOL_SEED_SPEC);
        syncIndustriesFromIndustryCode();
        for (SeedSpec seedSpec : POST_SYMBOL_SEED_SPECS) {
            seedIfTableEmpty(seedSpec);
        }
    }

    private void seedIfTableEmpty(SeedSpec seedSpec) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM " + seedSpec.tableName(), Integer.class);

        if (count != null && count > 0) {
            log.info("[SeedInit] Skip {}: already has {} rows.", seedSpec.tableName(), count);
            return;
        }

        Optional<Resource> latestSeedResource = findLatestSeedResource(seedSpec.filePrefix());
        if (latestSeedResource.isEmpty()) {
            log.warn("[SeedInit] Skip {}: no matching seed file found.", seedSpec.tableName());
            return;
        }

        Resource seedResource = latestSeedResource.get();
        String seedFileName = Objects.requireNonNullElse(seedResource.getFilename(), "unknown.sql");
        log.info("[SeedInit] Seeding {} using {}", seedSpec.tableName(), seedFileName);

        try {
            String sql = StreamUtils.copyToString(seedResource.getInputStream(), StandardCharsets.UTF_8);
            jdbcTemplate.execute(sql);
            Integer inserted = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM " + seedSpec.tableName(), Integer.class);
            log.info("[SeedInit] Completed {}: {} rows.", seedSpec.tableName(), inserted);
        } catch (Exception e) {
            log.error("[SeedInit] Failed {}: {}", seedSpec.tableName(), e.getMessage(), e);
        }
    }

    private Optional<Resource> findLatestSeedResource(String filePrefix) {
        try {
            Resource[] resources = resourcePatternResolver.getResources(
                    String.format(SEED_FILE_PATTERN, filePrefix));

            return Arrays.stream(resources)
                    .filter(Resource::exists)
                    .filter(Resource::isReadable)
                    .max(Comparator.comparing(resource ->
                            Objects.requireNonNullElse(resource.getFilename(), "")));
        } catch (IOException e) {
            log.error("[SeedInit] Seed lookup failed for {}: {}", filePrefix, e.getMessage(), e);
            return Optional.empty();
        }
    }

    private void syncIndustriesFromIndustryCode() {
        Integer symbolCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM symbols", Integer.class);
        if (symbolCount == null || symbolCount == 0) {
            log.info("[SeedInit] Skip industries sync: symbols table is empty.");
            return;
        }

        int backfilledCodes = jdbcTemplate.update(BACKFILL_SYMBOL_INDUSTRY_CODE_FROM_NAME_SQL);
        Integer codedSymbolCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM symbols WHERE industry_code IS NOT NULL AND TRIM(industry_code) <> ''",
                Integer.class);
        if (codedSymbolCount == null || codedSymbolCount == 0) {
            log.warn("[SeedInit] Skip industries sync: no symbols.industry_code values found.");
            return;
        }

        int linkedSymbols = jdbcTemplate.update(LINK_SYMBOL_INDUSTRY_BY_CODE_SQL);
        int syncedSectors = jdbcTemplate.update(SYNC_SECTOR_MAJOR_FROM_SECTOR_SQL);
        Integer unmatchedIndustryCodeCount = jdbcTemplate.queryForObject(
                """
                        SELECT COUNT(*)
                        FROM symbols s
                        LEFT JOIN industries i ON i.code = TRIM(s.industry_code)
                        WHERE s.industry_code IS NOT NULL
                          AND TRIM(s.industry_code) <> ''
                          AND i.id IS NULL
                        """,
                Integer.class);
        Integer industryCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM industries", Integer.class);
        Integer linkedCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM symbols WHERE industry_id IS NOT NULL",
                Integer.class);

        log.info("[SeedInit] Industries sync done. symbols={} backfilledCodes={} codedSymbols={} unmatchedCodes={} linkedSymbols={} linkedTotal={} sectorsSynced={} industries={}",
                symbolCount, backfilledCodes, codedSymbolCount, unmatchedIndustryCodeCount, linkedSymbols, linkedCount, syncedSectors, industryCount);
    }

    private record SeedSpec(String tableName, String filePrefix) {}
}
