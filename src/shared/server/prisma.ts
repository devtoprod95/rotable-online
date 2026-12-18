import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { SLOW_QUERY_MS } from "@/features/system/domain/system";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * Prisma Client(싱글톤). 개발 모드의 핫 리로드에서 클라이언트가 여러 개 생기지 않도록 globalThis 에 보관한다.
 *
 * rotable(오프라인)과 같은 DB 서버를 쓰되, 이 앱은 DB_SCHEMA(기본 public_online) 스키마만 사용한다.
 * 어댑터 옵션 schema 가 search_path 를 그 스키마 하나로 고정하므로 rotable 의 public 테이블에는 접근하지 않는다.
 * (scripts/migrate.mjs 도 같은 규칙으로 연결한다. 환경변수 이름은 rotable 의 DB_* 와 같다.)
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaSchemaKey?: string; onlinePool?: Pool };
// 개발 서버와 운영 서버가 같은 세션 한도(15개)를 공유한다. 개발 환경에서는 초과 요청을 풀에서 대기시킨다.
const POOL_MAX = process.env.NODE_ENV === "development" ? 3 : 10;

// `prisma generate` 로 컬럼이 바뀌면 이 값이 달라진다. 개발 서버는 핫 리로드 때 globalThis 의 옛 클라이언트를 그대로 써서
// 새 컬럼이 undefined 로 오므로, 값이 달라졌으면 클라이언트를 새로 만든다(서버 재시작이 필요 없게).
const SCHEMA_KEY = JSON.stringify([POOL_MAX, Object.entries(Prisma).filter(([name]) => name.endsWith("ScalarFieldEnum"))]);

export function getSchema(): string {
  const schema = process.env.DB_SCHEMA ?? "public_online";
  if (!/^[a-z_][a-z0-9_]*$/.test(schema) || schema === "public") {
    throw new Error("DB_SCHEMA 는 소문자·숫자·_ 만 쓸 수 있고 public 은 사용할 수 없습니다.");
  }

  return schema;
}

function createClient(): PrismaClient {
  const { DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD, DB_SSLMODE } = process.env;
  if (!DB_HOST || !DB_DATABASE || !DB_USERNAME) {
    throw new Error("DB_HOST, DB_DATABASE, DB_USERNAME 환경변수가 필요합니다.");
  }

  // 연결 풀을 직접 만들어 넘긴다: 느린 쿼리를 기록할 때 그 순간 연결을 기다리던 쿼리 수를 함께 남기려고(아래 $on).
  // 스키마 변경으로 Prisma Client를 교체해도 기존 연결 풀을 재사용한다.
  const pool = globalForPrisma.onlinePool ??= new Pool(
    {
      host:     DB_HOST,
      port:     Number(DB_PORT ?? 5432),
      database: DB_DATABASE,
      user:     DB_USERNAME,
      password: DB_PASSWORD,
      max:      POOL_MAX,
      idleTimeoutMillis: process.env.NODE_ENV === "development" ? 30_000 : 300_000,
      keepAlive:         true,
      // Supabase 는 SSL 이 필요하다. DB_SSLMODE=disable 이면 끈다.
      ssl:      DB_SSLMODE === "disable" ? false : { rejectUnauthorized: false },
    },
  );
  const adapter = new PrismaPg(pool, { schema: getSchema() });

  // 쿼리 시간을 잰다. 값(params)은 전화번호·해시가 섞일 수 있어 남기지 않는다.
  // SLOW_QUERY_MS 이상 걸린 쿼리는 system_logs 에 기록한다(서버 대시보드).
  // 이 시간에는 DB 가 실제로 쿼리를 처리한 시간뿐 아니라 풀에서 연결이 날 때까지 기다린 시간도 들어간다. 그래서 기록에 그 순간의 풀 상태를 붙인다:
  // "연결 대기"가 크면 쿼리가 무거운 게 아니라 한 요청이 동시에 너무 많은 쿼리를 보낸 것이다(회원마다 따로 조회하는 코드 등). 모든 쿼리를 콘솔에 찍지는 않는다(개발 로그 파일이 계속 커지고 개발 서버가 다시 그리는 원인이 됐다).
  const client = new PrismaClient({ adapter, log: [{ emit: "event", level: "query" }] });
  client.$on("query", (e) => {
    // 기록 자체의 쿼리(system_logs)는 건너뛴다. 기록이 기록을 낳지 않게 한다. 순환 import 를 피하려고 동적으로 불러온다.
    if (e.duration >= SLOW_QUERY_MS && !e.query.includes("system_logs")) {
      const poolState = `[연결 대기 ${pool.waitingCount} · 사용 중 ${pool.totalCount - pool.idleCount}/${POOL_MAX}]`;
      void import("@/features/system/server/repository").then((m) => m.addLog("slow_query", e.query.replace(/\s+/g, " ").slice(0, 200), `${poolState} ${e.query.replace(/\s+/g, " ").slice(0, 1900)}`, e.duration));
    }
  });

  return client as unknown as PrismaClient;
}

// `next build` 의 페이지 데이터 수집 단계에서도 이 모듈이 import 된다. 빌드에는 DB_* 환경변수가 없으므로
// 클라이언트는 처음 쓰는 시점(요청 시)에 만든다.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (globalForPrisma.prisma && globalForPrisma.prismaSchemaKey !== SCHEMA_KEY) {
      void globalForPrisma.prisma.$disconnect().catch(() => undefined);
      globalForPrisma.prisma = undefined;
    }

    globalForPrisma.prismaSchemaKey = SCHEMA_KEY;

    const client = (globalForPrisma.prisma ??= createClient());
    const value  = Reflect.get(client, prop, client);

    return typeof value === "function" ? value.bind(client) : value;
  },
});

/** 유니크 제약 위반(P2002)인가. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
