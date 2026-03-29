# ATM 프로젝트 포팅 가이드

## 1. 문서 목적
- GitLab 소스 클론 이후, 로컬/서버에서 빌드 및 배포할 수 있도록 필수 정보를 정리합니다.
- 빌드/실행/배포에 필요한 환경변수, 제품 버전, 외부 서비스 가입 정보를 한 문서에서 확인할 수 있게 합니다.

## 2. 구성 요약
- `apps/frontend`: Next.js 프론트엔드 (기본 포트 `3000`)
- `apps/backend`: Spring Boot 백엔드 (기본 포트 `8080`)
- `docker`: PostgreSQL/Redis 및 서버 배포용 Docker Compose 파일

## 3. 사용 제품 및 버전 (IDE 포함)
| 구분 | 제품/런타임 | 버전/이미지 | 주요 설정값 |
|---|---|---|---|
| JVM (백엔드) | Eclipse Temurin | `21` (`eclipse-temurin:21-jdk-alpine`, `21-jre-alpine`) | Java Toolchain `21` |
| 빌드 도구 (백엔드) | Gradle Wrapper | `8.14.4` | `apps/backend/gradle/wrapper/gradle-wrapper.properties` |
| 백엔드 프레임워크 | Spring Boot | `3.4.3` | 기본 포트 `8080`, 프로필 `local/prod` |
| WAS | Spring Boot 내장 WAS | Spring Boot 관리 버전 | `server.port=8080` |
| 웹서버/리버스 프록시 | Nginx | `nginx:alpine` | TLS(443), API 라우팅, rate limit |
| 프론트엔드 런타임 | Node.js | `20` (`node:20-alpine`) | `pnpm` 사용 |
| 프론트엔드 프레임워크 | Next.js | `16.1.6` | 기본 포트 `3000` |
| DB | PostgreSQL + pgvector | `pgvector/pgvector:pg15` | 포트 `5432` |
| 캐시 | Redis | `redis:7-alpine`(로컬), `redis:alpine`(서버) | 비밀번호 필수 |
| CI/CD | Jenkins | Docker Compose 서비스 | `master` 브랜치만 CD |
| IDE (권장) | IntelliJ IDEA / VS Code | IntelliJ 2024.x+ 권장 | `.idea` 기준 Java languageLevel `JDK_21` |

## 4. 환경변수 상세
실제 키/시크릿 값은 절대 저장소에 커밋하지 않습니다.

### 4.1 `/apps/backend/.env`
- `DB_HOST`: PostgreSQL 호스트 주소
- `DB_PORT`: PostgreSQL 포트
- `DB_NAME`: PostgreSQL 데이터베이스 이름
- `DB_USER`: PostgreSQL 사용자명
- `DB_PASSWORD`: PostgreSQL 비밀번호
- `REDIS_HOST`: Redis 호스트 주소
- `REDIS_PORT`: Redis 포트
- `REDIS_PASSWORD`: Redis 비밀번호
- `DART_API_KEY`: DART Open API 키
- `DATA_API_KEY`: 공공데이터포털 API 키
- `KIS_API_KEY`: 한국투자증권 API 키
- `KIS_API_SECRET`: 한국투자증권 API 시크릿 키
- `KAKAO_CLIENT_ID`: 카카오 소셜 로그인 클라이언트 ID
- `KAKAO_CLIENT_SECRET`: 카카오 소셜 로그인 클라이언트 시크릿
- `NAVER_CLIENT_ID`: 네이버 소셜 로그인 클라이언트 ID
- `NAVER_CLIENT_SECRET`: 네이버 소셜 로그인 클라이언트 시크릿
- `GOOGLE_CLIENT_ID`: 구글 소셜 로그인 클라이언트 ID
- `GOOGLE_CLIENT_SECRET`: 구글 소셜 로그인 클라이언트 시크릿
- `JWT_SECRET`: JWT 토큰 서명용 시크릿 키
- `GEMINI_API_KEY`: Gemini API 키
- `ENCRYPTION_MASTER_KEY`: API 키 암호화용 AES-256 마스터 키

### 4.2 `/apps/frontend/.env`
- `NEXT_PUBLIC_API_URL`: 프론트엔드에서 사용할 백엔드 API 기본 URL

### 4.3 `/docker/.env`
- `POSTGRES_USER`: Docker PostgreSQL 사용자명
- `POSTGRES_PASSWORD`: Docker PostgreSQL 비밀번호
- `POSTGRES_DB`: Docker PostgreSQL 데이터베이스 이름
- `REDIS_PASSWORD`: Docker Redis 비밀번호

### 4.4 추가 런타임/빌드 환경변수 (`application*.yml` 참조)
- `SPRING_PROFILES_ACTIVE`: Spring 프로필 (`local` 기본)
- `AUTH_REDIRECT_URI`: OAuth 로그인 완료 후 프론트 콜백 URI
- `SIGNUP_REDIRECT_URI`: 회원가입 플로우용 콜백 URI
- `KIS_BASE_URL`: 한국투자증권 API 기본 URL
- `KIS_APP_KEY`, `KIS_APP_SECRET`: KIS 키/시크릿 (없으면 `KIS_API_KEY`, `KIS_API_SECRET` 대체 사용)
- `KIS_MANUAL_TOKEN`: 수동 토큰 사용 시 토큰 값
- `KIS_WS_URL`, `KIS_WS_TR_ID`, `KIS_WS_CUST_TYPE`, `KIS_WS_RECONNECT_DELAY_MS`: KIS 웹소켓 설정
- `MARKET_DATA_*`: 장데이터 수집 스케줄/조회 범위 설정
- `KRX_OPEN_API_AUTH_KEY`, `KRX_OPEN_API_KOSPI200_URL`, `KRX_OPEN_API_CODE_FIELDS`: KRX Open API 연동(옵션)
- `DART_API_BASE_URL`, `DART_API_MIN_INTERVAL_MS`, `DART_API_MAX_CALLS_PER_RUN`: DART 호출 정책

### 4.5 Jenkins/CD 파이프라인 환경변수
- `COMPOSE_FILE`: `docker/docker-compose.server-build.yml`
- Jenkins 컨테이너 경로 `/var/jenkins_home/envs/*`를 `docker/jenkins/envs/*`로 복사해 배포에 사용
- `docker compose --env-file docker/jenkins/envs/docker/.env ...` 형태로 배포 실행

## 5. 로컬 실행 (개발)
### 5.1 인프라(PostgreSQL/Redis) 실행
```bash
cd docker
docker compose up -d
```

### 5.2 백엔드 실행
```bash
cd ../apps/backend
./gradlew bootRun
```

Windows PowerShell에서 wrapper 실행이 안 되면:
```powershell
.\gradlew.bat bootRun
```

### 5.3 프론트엔드 실행
```bash
cd ../apps/frontend
pnpm install
pnpm dev
```

### 5.4 접속 확인
- 프론트엔드: `http://localhost:3000`
- 백엔드: `http://localhost:8080`

## 6. 배포 시 특이사항
- Jenkins 파이프라인에서 CD는 `master` 브랜치일 때만 수행됩니다.
- 변경 파일이 있는 컴포넌트만 선택적으로 빌드/배포됩니다.
- 서버 배포 compose(`docker-compose.server-build.yml`)에서 백엔드는 `DB_HOST=postgres`, `REDIS_HOST=redis`를 강제 사용합니다.
- `JAVA_TOOL_OPTIONS=-Xms1g -Xmx6g ...`가 서버 배포 백엔드 컨테이너에 주입됩니다.
- Nginx는 `443` TLS 종단을 담당하고, `/api/*`는 backend, `/`는 frontend로 프록시합니다.
- SSE 엔드포인트(`/api/strategies/backtests/.../stream`)는 `proxy_buffering off`로 설정되어 있습니다.
- 서버 compose의 DB/Redis는 `127.0.0.1` 바인딩으로 외부 직접 접근을 제한합니다.

## 7. DB 접속 정보 및 주요 계정/프로퍼티 정의 파일 목록
| 파일 경로 | 용도 | 주요 항목 |
|---|---|---|
| `apps/backend/.env` | 백엔드 로컬/서버 실행 기본 시크릿 | DB, Redis, OAuth, JWT, KIS, DART, Gemini |
| `apps/frontend/.env` | 프론트 실행 변수 | `NEXT_PUBLIC_API_URL` |
| `docker/.env` | 로컬 Docker DB/Redis 변수 | `POSTGRES_*`, `REDIS_PASSWORD` |
| `apps/backend/src/main/resources/application.yml` | 공통 설정/시장데이터 설정 | `SPRING_PROFILES_ACTIVE`, `MARKET_DATA_*`, `KRX_OPEN_API_*` |
| `apps/backend/src/main/resources/application-local.yml` | 로컬 프로필 DB/Redis/OAuth/KIS 설정 | `DB_*`, `REDIS_*`, OAuth, `KIS_*`, `JWT_SECRET` |
| `apps/backend/src/main/resources/application-prod.yml` | 운영 프로필 DB/Redis/OAuth/KIS 설정 | `DB_*`, `REDIS_*`, OAuth, `KIS_*`, `JWT_SECRET` |
| `docker/docker-compose.yml` | 로컬 인프라 실행 정의 | postgres/redis 서비스, env_file `.env` |
| `docker/docker-compose.server-build.yml` | 서버 통합 배포 정의 | jenkins, postgres, redis, backend, frontend, nginx |
| `docker/jenkins/envs/*` | 서버 배포 시 참조되는 실환경 변수 위치 | `backend/.env`, `frontend/.env`, `docker/.env` |
| `apps/backend/src/main/resources/db/migration/*.sql` | DB 스키마/Flyway 마이그레이션 | 테이블/인덱스/제약조건 정의 |

## 8. 외부 서비스 가입/활용 정보
| 서비스 | 활용 목적 | 필수 정보(환경변수) |
|---|---|---|
| 한국투자증권 Open API | 시세/주문/잔고 등 증권 연동 | `KIS_API_KEY`, `KIS_API_SECRET` (또는 `KIS_APP_KEY`, `KIS_APP_SECRET`) |
| DART Open API | 기업 공시/재무 데이터 수집 | `DART_API_KEY` |
| 공공데이터포털(data.go.kr) | 공공 데이터 API 활용 | `DATA_API_KEY` |
| Google OAuth | 소셜 로그인 | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Kakao OAuth | 소셜 로그인 | `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET` |
| Naver OAuth | 소셜 로그인 | `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` |
| Gemini API | 챗봇/생성형 AI 기능 | `GEMINI_API_KEY` |
| (옵션) KRX Open API | 지수/유니버스 보조 수집 | `KRX_OPEN_API_AUTH_KEY` 등 |

## 9. 서버 배포 실행 (참고)
`docker/docker-compose.server-build.yml` 기준 실행 시 다음 env 파일 경로를 먼저 준비해야 합니다.
- `docker/jenkins/envs/backend/.env`
- `docker/jenkins/envs/frontend/.env`
- `docker/jenkins/envs/docker/.env`

```bash
cd docker
docker compose -f docker-compose.server-build.yml up -d --build
```
