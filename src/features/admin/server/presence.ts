import "server-only";
import { ADMIN_ONLINE_WINDOW_MIN } from "@/features/system/domain/system";
import { getRedis } from "@/shared/server/redis";

/**
 * 접속 중인 관리자(서버 대시보드). rotable 의 online_admin:{id} 와 같은 방식이다.
 * 관리자 화면이 열려 있는 동안 주기적으로 touchPresence 가 부르고, 키는 TTL 이 지나면 저절로 사라진다.
 * Redis 접속 정보가 없으면(로컬) 이 서버의 메모리에 둔다.
 */
const KEY_PREFIX = "rotable-online:online_admin:";
const TTL_SECS   = ADMIN_ONLINE_WINDOW_MIN * 60;

export interface OnlineAdmin {
  id:       number;
  name:     string;
  username: string;
  page:     string;
  seenAt:   Date;
}

const globalForPresence = globalThis as unknown as { presence?: Map<number, OnlineAdmin> };

const memory = (): Map<number, OnlineAdmin> => (globalForPresence.presence ??= new Map());

export async function touchPresence(admin: { id: number; name: string; username: string }, page: string): Promise<void> {
  try {
    const redis = getRedis();

    if (redis === null) {
      memory().set(admin.id, { ...admin, page, seenAt: new Date() });

      return;
    }

    const key = `${KEY_PREFIX}${admin.id}`;
    await redis.multi().hset(key, { id: String(admin.id), name: admin.name, username: admin.username, page, seenAt: new Date().toISOString() }).expire(key, TTL_SECS).exec();
  } catch {
    // 표시용 기록이라 실패해도 무시한다.
  }
}

/** 지금 접속 중인 관리자(최근 활동순). Redis 에 닿지 못하면 null. */
export async function listOnlineAdmins(): Promise<OnlineAdmin[] | null> {
  try {
    const redis = getRedis();

    if (redis === null) {
      const since = Date.now() - TTL_SECS * 1000;

      return [...memory().values()].filter((a) => a.seenAt.getTime() >= since).sort((a, b) => b.seenAt.getTime() - a.seenAt.getTime());
    }

    // KEYS 는 서버를 멈출 수 있어 SCAN 으로 훑는다.
    const keys: string[] = [];
    let cursor = "0";
    do {
      const [next, found] = await redis.scan(cursor, "MATCH", `${KEY_PREFIX}*`, "COUNT", 100);
      cursor = next;
      keys.push(...found);
    } while (cursor !== "0");

    const pipeline = redis.pipeline();
    keys.forEach((key) => pipeline.hgetall(key));
    const results = (await pipeline.exec()) ?? [];

    return results
      .map(([, data]) => data as Record<string, string>)
      .filter((d) => d && d.id)
      .map((d) => ({ id: Number(d.id), name: d.name, username: d.username, page: d.page, seenAt: new Date(d.seenAt) }))
      .sort((a, b) => b.seenAt.getTime() - a.seenAt.getTime());
  } catch {
    return null;
  }
}
