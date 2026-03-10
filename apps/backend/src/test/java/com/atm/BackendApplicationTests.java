package com.atm;

import io.github.cdimascio.dotenv.Dotenv;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import java.nio.file.Files;
import java.nio.file.Paths;

@SpringBootTest
class BackendApplicationTests {

    static {
        loadDotenv(".");
    }

    private static boolean loadDotenv(String directory) {
        try {
            if (!Files.exists(Paths.get(directory, ".env"))) {
                return false;
            }

            Dotenv dotenv = Dotenv.configure()
                    .directory(directory)
                    .ignoreIfMissing()
                    .load();

            if (dotenv != null && !dotenv.entries().isEmpty()) {
                dotenv.entries().forEach(entry -> System.setProperty(entry.getKey(), entry.getValue()));
                return true;
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    @Test
    void contextLoads() {
    }
}
