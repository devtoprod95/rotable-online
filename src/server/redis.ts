import "server-only";
import { Redis, type RedisOptions } from "ioredis";

/**
 * Redis 연결 공통(작업 큐와 실시간 알림이 함께 쓴다). 라라벨의 QUEUE_CONNECTION 처럼 환경변수로 켜고 끈다.
 *   QUEUE_CONNECTION=sync  (기본, 로컬) Redis 를 쓰지 않는다. 큐는 즉시 실행, 실시간 알림은 이 서버 안에서만 전달.
 *   QUEUE_CONNECTION=redis (운영)       REDIS_URL 의 Redis 를 쓴다.
 */
const globalForRedis = globalThis as unknown as { redis?: Redis };

export type QueueMode = "sync" | "redis";

export const queueMode  = (): QueueMode => (process.env.QUEUE_CONNECTION === "redis" ? "redis" : "sync");
/** Redis 를 쓰는가(redis 모드이고 REDIS_URL 이 있다). */
export const isRedisEnabled = (): boolean => queueMode() === "redis" && Boolean(process.env.REDIS_URL);

export function redisOptions(): RedisOptions {
  const url = new URL(process.env.REDIS_URL ?? "");

  return {
    host:                 url.hostname,
    port:                 Number(url.port || 6379),
    username:             decodeURIComponent(url.username) || undefined,
    password:             decodeURIComponent(url.password) || undefined,
    tls:                  url.protocol === "rediss:" ? {} : undefined,
    family:               0, // Railway 내부망(IPv6)과 IPv4 모두 접속
    maxRetriesPerRequest: null,
  };
}

/** 명령용(PING, PUBLISH) 공용 연결. 구독(subscribe)에는 쓰지 못하니 createRedis() 로 따로 만든다. */
export function getRedis(): Redis | null {
  if (!isRedisEnabled()) {
    return null;
  }

  return (globalForRedis.redis ??= new Redis(redisOptions()));
}

export function createRedis(): Redis {
  return new Redis(redisOptions());
}
