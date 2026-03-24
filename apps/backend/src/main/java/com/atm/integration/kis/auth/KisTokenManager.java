package com.atm.integration.kis.auth;

import com.atm.integration.kis.auth.dto.KisTokenResponse;
import com.atm.integration.kis.config.KisProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
@Component
@RequiredArgsConstructor
public class KisTokenManager {

    private static final String TOKEN_FILE_NAME = ".kis_token.txt";
    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final KisAuthClient kisAuthClient;
    private final KisProperties kisProperties;

    private final AtomicReference<String> tokenCache = new AtomicReference<>(null);
    private LocalDateTime tokenExpiry = LocalDateTime.MIN;
    private final Path tokenFilePath = resolveTokenFilePath();

    @PostConstruct
    public void init() {
        log.info("[KisTokenManager] Token file path: {}", tokenFilePath.toAbsolutePath());
        loadTokenFromFile();
    }

    private Path resolveTokenFilePath() {
        Path cwd = Paths.get("").toAbsolutePath().normalize();
        Path repoBackendDir = cwd.resolve("apps").resolve("backend");

        if (Files.isDirectory(repoBackendDir)) {
            return repoBackendDir.resolve(TOKEN_FILE_NAME);
        }

        if (cwd.getFileName() != null && "backend".equalsIgnoreCase(cwd.getFileName().toString())) {
            return cwd.resolve(TOKEN_FILE_NAME);
        }

        return cwd.resolve(TOKEN_FILE_NAME);
    }

    private boolean loadTokenFromFile() {
        try {
            if (!Files.exists(tokenFilePath)) {
                return false;
            }

            String content = Files.readString(tokenFilePath).trim();
            String[] parts = content.split("\\|");
            if (parts.length < 2) {
                return false;
            }

            String token = parts[0];
            long expiryEpoch = Long.parseLong(parts[1]);
            LocalDateTime expiry = LocalDateTime.ofEpochSecond(expiryEpoch, 0, ZoneOffset.UTC);

            if (LocalDateTime.now().isBefore(expiry)) {
                tokenCache.set(token);
                tokenExpiry = expiry;
                log.info("[KisTokenManager] Loaded valid token from local cache. Valid until: {}",
                        expiry.format(DATE_FORMATTER));
                return true;
            }

            return false;
        } catch (Exception e) {
            log.warn("[KisTokenManager] Failed to load token from file: {}", e.getMessage());
            return false;
        }
    }

    private boolean isTokenFileMissingOrExpired() {
        try {
            if (!Files.exists(tokenFilePath)) {
                return true;
            }

            String content = Files.readString(tokenFilePath).trim();
            String[] parts = content.split("\\|");
            if (parts.length < 2) {
                return true;
            }

            long expiryEpoch = Long.parseLong(parts[1]);
            LocalDateTime expiry = LocalDateTime.ofEpochSecond(expiryEpoch, 0, ZoneOffset.UTC);
            return !LocalDateTime.now().isBefore(expiry);
        } catch (Exception e) {
            log.warn("[KisTokenManager] Failed to validate token file. Will refresh token: {}", e.getMessage());
            return true;
        }
    }

    private void saveTokenToFile(String token, LocalDateTime expiry) {
        try {
            long expiryEpoch = expiry.toEpochSecond(ZoneOffset.UTC);
            String humanReadableExpiry = expiry.format(DATE_FORMATTER);
            String content = String.format("%s|%d|%s", token, expiryEpoch, humanReadableExpiry);

            Path parent = tokenFilePath.getParent();
            if (parent != null) {
                Files.createDirectories(parent);
            }
            Files.writeString(tokenFilePath, content);
        } catch (Exception e) {
            log.error("[KisTokenManager] Failed to save token to file: {}", e.getMessage());
        }
    }

    public String getAccessToken() {
        return getAccessToken(false);
    }

    public String getAccessToken(boolean forceRefresh) {
        String manualToken = kisProperties.getManualToken();
        if (manualToken != null && !manualToken.trim().isEmpty()) {
            if (forceRefresh) {
                log.warn("[KisTokenManager] Force refresh requested, but manual token is configured. Using manual token as-is.");
            }
            log.debug("[KisTokenManager] Using manual token from configuration.");
            return manualToken;
        }

        if (!forceRefresh) {
            if (tokenCache.get() == null && loadTokenFromFile()) {
                return tokenCache.get();
            }

            if (tokenCache.get() != null && LocalDateTime.now().isBefore(tokenExpiry) && !isTokenFileMissingOrExpired()) {
                return tokenCache.get();
            }
        }

        synchronized (this) {
            if (!forceRefresh) {
                if (tokenCache.get() == null && loadTokenFromFile()) {
                    return tokenCache.get();
                }

                if (tokenCache.get() != null && LocalDateTime.now().isBefore(tokenExpiry) && !isTokenFileMissingOrExpired()) {
                    return tokenCache.get();
                }
            }

            if (forceRefresh) {
                log.warn("[KisTokenManager] Force refreshing KIS access token.");
            }
            return refreshTokenInternal();
        }
    }

    public void invalidateCachedToken() {
        String manualToken = kisProperties.getManualToken();
        if (manualToken != null && !manualToken.trim().isEmpty()) {
            log.warn("[KisTokenManager] Token invalidation requested, but manual token is configured. Invalidation skipped.");
            return;
        }

        synchronized (this) {
            tokenCache.set(null);
            tokenExpiry = LocalDateTime.MIN;
            try {
                Files.deleteIfExists(tokenFilePath);
            } catch (Exception e) {
                log.warn("[KisTokenManager] Failed to delete token cache file during invalidation: {}", e.getMessage());
            }
        }
    }

    private String refreshTokenInternal() {
        log.info("[KisTokenManager] Local token file is missing or expired. Requesting new KIS access token on port 9443...");

        try {
            KisTokenResponse response = kisAuthClient.issueToken();
            if (response != null && response.getAccess_token() != null) {
                tokenCache.set(response.getAccess_token());
                tokenExpiry = LocalDateTime.now().plusSeconds(response.getExpires_in() - 3600);
                saveTokenToFile(tokenCache.get(), tokenExpiry);
                log.info("[KisTokenManager] Token refreshed successfully. Valid until: {}",
                        tokenExpiry.format(DATE_FORMATTER));
                return tokenCache.get();
            }
            log.error("[KisTokenManager] Token response is null or invalid.");
            throw new RuntimeException("Failed to get KIS access token");
        } catch (Exception e) {
            log.error("[KisTokenManager] Token request failed. If blocked, set KIS_MANUAL_TOKEN in .env: {}",
                    e.getMessage());
            throw new RuntimeException(
                    "KIS Token Generation Failed. If you are behind a firewall on port 9443, please set KIS_MANUAL_TOKEN in your .env",
                    e);
        }
    }
}
