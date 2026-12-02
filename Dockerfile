# Railway 배포용 이미지. (로컬 개발은 docker/Dockerfile.local)
# ---- 1단계: 의존성 + 빌드 ----
FROM node:24-alpine AS build

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# postinstall 이 `prisma generate` 를 실행하므로 스키마와 설정을 npm ci 전에 복사한다.
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

COPY . .
# 빌드에는 DB 접속 정보가 필요 없다. (요청 시점에 환경변수를 읽는다)
RUN npm run build

# ---- 마이그레이션용 pg ----
# standalone 번들에는 pg 가 들어 있다고 보장할 수 없어서, 마이그레이션 스크립트가 쓰는 pg 만 따로 설치한다.
FROM node:24-alpine AS migrate-deps
WORKDIR /m
COPY package.json package-lock.json ./
RUN PG_VERSION="$(node -p "require('./package-lock.json').packages['node_modules/pg'].version")" \
 && npm init -y >/dev/null && npm install --omit=dev --no-audit --no-fund "pg@${PG_VERSION}"

# ---- 2단계: 실행 ----
FROM node:24-alpine AS runner

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    TZ=Asia/Seoul \
    HOSTNAME=0.0.0.0

WORKDIR /app

RUN apk add --no-cache tzdata

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

# 마이그레이션: Railway 셸(railway ssh)이나 배포 후 명령에서 `npm run db:migrate` 로 실행한다. (artisan migrate 와 같은 용도)
COPY --from=migrate-deps --chown=node:node /m/node_modules ./node_modules
COPY --chown=node:node package.json ./package.json
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node db ./db

USER node

# Railway 가 PORT 를 주입한다. standalone server.js 가 PORT 를 읽는다.
EXPOSE 3000
CMD ["node", "server.js"]
