import "server-only";
import os from "node:os";
import si from "systeminformation";
import { pingRedis, queueMode } from "@/features/system/server/queue";
import { pingDatabase } from "@/features/system/server/repository";

/** 서버 상태 수집(systeminformation + Node). 서버 대시보드 전용. */

export interface ServerStatus {
  uptimeSec:     number;
  cpuPercent:    number;
  loadAvg:       number[];
  cpuCores:      number;
  memTotal:      number;
  memUsed:       number;
  processRss:    number;
  heapUsed:      number;
  disk:          { mount: string; size: number; used: number; percent: number } | null;
  nodeVersion:   string;
  platform:      string;
  environment:   string;
  timezone:      string;
  commit:        string;
  deployedAt:    string;
  checkedAt:     Date;
}

export async function getServerStatus(): Promise<ServerStatus> {
  const [load, mem, disks] = await Promise.all([si.currentLoad(), si.mem(), si.fsSize().catch(() => [])]);
  // 가장 큰 디스크 하나만 보여 준다(컨테이너에서는 / 가 보통 그것이다).
  const main = [...disks].sort((a, b) => b.size - a.size)[0];

  return {
    uptimeSec:   Math.round(process.uptime()),
    cpuPercent:  Math.round(load.currentLoad * 10) / 10,
    loadAvg:     os.loadavg().map((n) => Math.round(n * 100) / 100),
    cpuCores:    os.cpus().length,
    memTotal:    mem.total,
    memUsed:     mem.active,
    processRss:  process.memoryUsage().rss,
    heapUsed:    process.memoryUsage().heapUsed,
    disk:        main ? { mount: main.mount, size: main.size, used: main.used, percent: Math.round(main.use * 10) / 10 } : null,
    nodeVersion: process.version,
    platform:    `${os.type()} ${os.release()} (${os.arch()})`,
    environment: process.env.NODE_ENV ?? "development",
    timezone:    process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    commit:      (process.env.RAILWAY_GIT_COMMIT_SHA ?? "").slice(0, 7),
    deployedAt:  process.env.RAILWAY_DEPLOYMENT_ID ?? "",
    checkedAt:   new Date(),
  };
}

export interface ConnectionCheck {
  label:  string;
  ok:     boolean;
  detail: string;
}

/** 연결·설정 점검. 값(비밀번호·토큰)은 보여 주지 않고 설정됐는지만 본다. */
export async function checkConnections(): Promise<ConnectionCheck[]> {
  const env        = process.env;
  const storage    = env.PHOTO_STORAGE ?? "local";
  const storageKey = storage === "firebase" ? ["FIREBASE_STORAGE_BUCKET", "FIREBASE_SERVICE_ACCOUNT"] : storage === "s3" ? ["AWS_BUCKET", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"] : [];
  const missing    = storageKey.filter((key) => !env[key]);
  const [ping, redis] = await Promise.all([pingDatabase(), pingRedis()]);

  return [
    { label: "데이터베이스", ok: ping !== null, detail: ping === null ? "연결하지 못했어요" : `응답 ${ping}ms (스키마 ${env.DB_SCHEMA ?? "public_online"})` },
    {
      label:  "Redis",
      ok:     redis !== null,
      detail: redis === undefined ? "설정 안 됨(알림·접속 중 관리자는 서버 메모리로 대신해요)" : redis === null ? "연결하지 못했어요(REDIS_HOST, REDIS_PASSWORD 확인)" : `응답 ${redis}ms`,
    },
    {
      label:  "작업 큐",
      ok:     queueMode() === "sync" || redis !== null,
      detail: queueMode() === "sync" ? "sync 모드(큐에 넣는 즉시 바로 실행)" : redis === null ? "redis 모드인데 Redis 에 연결하지 못했어요" : "redis 모드(워커가 비동기로 처리)",
    },
    { label: "사진 저장소", ok: missing.length === 0, detail: missing.length === 0 ? `${storage} 설정됨` : `${storage}: ${missing.join(", ")} 이(가) 없어요` },
    { label: "텔레그램 알림", ok: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_ADMIN_CHAT_ID), detail: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_ADMIN_CHAT_ID ? "설정됨" : "TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID 가 없어요" },
    { label: "공개 주소", ok: Boolean(env.SITE_URL || env.RAILWAY_PUBLIC_DOMAIN), detail: env.SITE_URL || env.RAILWAY_PUBLIC_DOMAIN || "SITE_URL 이 없어요(링크 미리보기 주소가 localhost 가 돼요)" },
  ];
}
