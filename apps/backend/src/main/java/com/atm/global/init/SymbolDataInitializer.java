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
    private static final String SYNC_SECTOR_FIELDS_FROM_INDUSTRY_SQL = """
            UPDATE symbols s
            SET sector_major = p.name,
                sector_minor = i.name
            FROM industries i
            LEFT JOIN industries p ON p.id = i.parent_id
            WHERE s.industry_code IS NOT NULL
              AND TRIM(s.industry_code) <> ''
              AND i.code = TRIM(s.industry_code)
              AND (
                    s.sector_major IS DISTINCT FROM p.name
                 OR s.sector_minor IS DISTINCT FROM i.name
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
        int syncedSectors = jdbcTemplate.update(SYNC_SECTOR_FIELDS_FROM_INDUSTRY_SQL);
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
