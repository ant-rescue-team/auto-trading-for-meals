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
    private static final List<SeedSpec> SEED_SPECS = List.of(
            new SeedSpec("symbols", "symbols"),
            new SeedSpec("fundamentals_annual", "fundamentals_annual"),
            new SeedSpec("fundamentals_half", "fundamentals_half")
    );

    private final JdbcTemplate jdbcTemplate;
    private final ResourcePatternResolver resourcePatternResolver = new PathMatchingResourcePatternResolver();

    @Override
    public void run(ApplicationArguments args) {
        for (SeedSpec seedSpec : SEED_SPECS) {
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

    private record SeedSpec(String tableName, String filePrefix) {}
}