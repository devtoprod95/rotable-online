# Railway 배포용 이미지. (로컬 개발은 docker/Dockerfile.dev)
# ---- 1단계: 의존성 + 빌드 ----
FROM node:24-alpine AS build

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# 빌드에는 DB 접속 정보가 필요 없다. (요청 시점에 환경변수를 읽는다)
RUN npm run build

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

USER node

# Railway 가 PORT 를 주입한다. standalone server.js 가 PORT 를 읽는다.
EXPOSE 3000
CMD ["node", "server.js"]
