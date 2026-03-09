# ---------- Build Stage ----------
FROM node:20-alpine AS builder

WORKDIR /app

# npm 관련 전역 패키지로 pnpm 설치 (package.json에서 확인됨)
RUN npm install -g pnpm

# 의존성 설치를 위해 package 파일 먼저 복사 (캐시 활용)
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

# 소스 코드 전체 복사 후 빌드
COPY . .
RUN pnpm run build

# ---------- Production Stage ----------
FROM node:20-alpine

WORKDIR /app

# 실행 환경 설정 (Production 모드)
ENV NODE_ENV=production

# 빌더 이미지에서 실행 패키지 매니저(pnpm) 및 산출물 가져오기
RUN npm install -g pnpm

# 필요한 파일들만 Production 이미지로 복사
COPY --from=builder /app/package.json ./
# Next.js의 standalone 모드를 사용하지 않을 경우, node_modules와 .next 전체 복사
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

# 컨테이너 포트 3000 노출 (Nginx 연결용)
EXPOSE 3000

# 프로젝트 실행
CMD ["pnpm", "start"]
