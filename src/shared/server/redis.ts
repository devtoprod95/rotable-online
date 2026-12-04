import "server-only";
import { Redis, type RedisOptions } from "ioredis";

/**
 * Redis 연결 공통(작업 큐·실시간 알림·접속 중 관리자가 함께 쓴다).
 * 접속 정보는 rotable(라라벨)과 같은 이름을 쓴다: REDIS_HOST, REDIS_PORT, REDIS_PASSWORD (REDIS_USERNAME 은 선택). REDIS_URL 이 있으면 그것을 우선한다.
 * REDIS_HOST 와 REDIS_URL 이 모두 없으면 Redis 를 쓰지 않고, 알림·접속 중 관리자는 이 서버의 메모리로 대신한다(로컬 개발).
 * 작업 큐는 따로 QUEUE_CONNECTION 으로 고른다(라라벨과 같다):
 *   sync  (기본, 로컬) 큐에 넣는 즉시 동기로 실행한다. Redis 가 있어도 큐는 쓰지 않는다.
 *   redis (운영)       Redis 에 쌓고 워커가 비동기로 처리한다.
 */
const globalForRedis = globalThis as unknown as { redis?: Redis };

export type QueueMode = "sync" | "redis";

export const queueMode = (): QueueMode => (process.env.QUEUE_CONNECTION === "redis" ? "redis" : "sync");

/** Redis 접속 정보가 있는가. */
export const isRedisConfigured = (): boolean => Boolean(process.env.REDIS_URL || process.env.REDIS_HOST);

/** Redis 로 작업 큐를 쓰는가(redis 모드이고 접속 정보가 있다). */
export const isRedisEnabled = (): boolean => queueMode() === "redis" && isRedisConfigured();

export function redisOptions(): RedisOptions {
  const { REDIS_URL, REDIS_HOST, REDIS_PORT, REDIS_USERNAME, REDIS_PASSWORD } = process.env;
  const common: RedisOptions = {
    family:               0, // Railway 내부망(IPv6)과 IPv4 모두 접속
    maxRetriesPerRequest: null,
  };

  if (REDIS_URL) {
    const url = new URL(REDIS_URL);

    return {
      ...common,
      host:     url.hostname,
      port:     Number(url.port || 6379),
      username: decodeURIComponent(url.username) || undefined,
      password: decodeURIComponent(url.password) || undefined,
      tls:      url.protocol === "rediss:" ? {} : undefined,
    };
  }

  return { ...common, host: REDIS_HOST, port: Number(REDIS_PORT || 6379), username: REDIS_USERNAME || undefined, password: REDIS_PASSWORD || undefined };
}

/** 명령용(PING, PUBLISH) 공용 연결. 구독(subscribe)에는 쓰지 못하니 createRedis() 로 따로 만든다. */
export function getRedis(): Redis | null {
  if (!isRedisConfigured()) {
    return null;
  }

  return (globalForRedis.redis ??= new Redis(redisOptions()));
}

export function createRedis(): Redis {
  return new Redis(redisOptions());
}
