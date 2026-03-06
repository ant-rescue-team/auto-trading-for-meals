package com.atm.global.init;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;

import java.nio.charset.StandardCharsets;

/**
 * 애플리케이션 시작 시 symbols 테이블이 비어있으면
 * db/seed/symbols.sql을 실행해 종목 마스터 데이터를 적재합니다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SymbolDataInitializer implements ApplicationRunner {

    private static final String SEED_SQL_PATH = "db/seed/symbols.sql";

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM symbols", Integer.class);

        if (count != null && count > 0) {
            log.info("[SymbolInit] symbols 테이블에 이미 {}건 존재. 초기화 생략.", count);
            return;
        }

        log.info("[SymbolInit] symbols 테이블이 비어있음. {} 실행 중...", SEED_SQL_PATH);
        try {
            ClassPathResource resource = new ClassPathResource(SEED_SQL_PATH);
            String sql = StreamUtils.copyToString(resource.getInputStream(), StandardCharsets.UTF_8);
            jdbcTemplate.execute(sql);
            Integer inserted = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM symbols", Integer.class);
            log.info("[SymbolInit] 초기화 완료. {}건 적재됨.", inserted);
        } catch (Exception e) {
            log.error("[SymbolInit] 초기화 실패: {}", e.getMessage(), e);
        }
    }
}
