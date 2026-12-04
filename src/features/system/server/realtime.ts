import "server-only";
import { EventEmitter } from "node:events";
import type { Redis } from "ioredis";
import type { MemberEventType } from "@/features/system/domain/realtime";
import { createRedis, getRedis, isRedisConfigured } from "@/shared/server/redis";

/**
 * 회원별 실시간 알림 버스.
 * - Redis 접속 정보가 없으면(로컬): 이 서버 안의 EventEmitter 로만 전달한다.
 * - 있으면(운영): Redis pub/sub 으로 전달한다. 서버가 여러 대여도 회원이 연결된 서버가 받는다.
 * 보내는 쪽은 publishToMember, 받는 쪽(SSE 연결)은 subscribeMember 를 쓴다.
 */
const CHANNEL_PREFIX = "rotable-online:member:";

const globalForRealtime = globalThis as unknown as { bus?: EventEmitter; subscriber?: Redis };

const bus = (): EventEmitter => {
  globalForRealtime.bus ??= new EventEmitter().setMaxListeners(0);

  return globalForRealtime.bus;
};

/** redis 모드에서 서버당 한 번만 구독 연결을 만들고, 받은 메시지를 이 서버의 버스로 넘긴다. */
function ensureSubscriber(): void {
  if (!isRedisConfigured() || globalForRealtime.subscriber) {
    return;
  }

  const subscriber = createRedis();
  subscriber.on("error", (error) => console.error(`[realtime] ${error.message}`));
  subscriber.on("pmessage", (_pattern, channel, message) => bus().emit(channel, message));
  void subscriber.psubscribe(`${CHANNEL_PREFIX}*`);

  globalForRealtime.subscriber = subscriber;
}

/** 회원에게 "화면을 다시 읽어라" 알린다. 실패해도 본래 작업(소개 등)에 영향이 없도록 오류를 삼킨다. */
export async function publishToMember(memberId: number, type: MemberEventType): Promise<void> {
  const channel = `${CHANNEL_PREFIX}${memberId}`;

  try {
    const redis = getRedis();
    if (redis === null) {
      bus().emit(channel, type);
    } else {
      await redis.publish(channel, type);
    }
  } catch (error) {
    console.error(`[realtime] 알림을 보내지 못했어요: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** 회원 한 명의 알림을 받는다. 돌려주는 함수를 부르면 구독을 끝낸다. */
export function subscribeMember(memberId: number, onEvent: (type: string) => void): () => void {
  ensureSubscriber();

  const channel = `${CHANNEL_PREFIX}${memberId}`;
  bus().on(channel, onEvent);

  return () => {
    bus().off(channel, onEvent);
  };
}
