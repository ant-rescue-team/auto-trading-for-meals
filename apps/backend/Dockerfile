# ---------- Build Stage ----------
FROM eclipse-temurin:21-jdk-alpine AS builder

WORKDIR /build

# Gradle 구동에 필요한 파일들만 먼저 복사
COPY gradlew .
COPY gradle gradle
COPY build.gradle .
COPY settings.gradle .

# 소스코드 전체 복사 및 권한 부여
COPY src src
RUN chmod +x ./gradlew

# 테스트 제외하고 빈 Fat JAR 파일 생성
# (의존성 다운로드 시간 최소화를 위해 캐싱 활용이 좋지만, 기본 형태로 구성)
RUN ./gradlew bootJar -x test

# ---------- Production Stage ----------
FROM eclipse-temurin:21-jre-alpine

WORKDIR /app

# 빌더 이미지에서 생성된 JAR 파일 복사
COPY --from=builder /build/build/libs/*.jar app.jar

# 컨테이너 포트 8080 노출 (Nginx 및 다른 컨테이너 통신용)
EXPOSE 8080

# 애플리케이션 실행
ENTRYPOINT ["java", "-jar", "app.jar"]
