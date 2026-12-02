import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * Prisma Client(싱글톤). 개발 모드의 핫 리로드에서 클라이언트가 여러 개 생기지 않도록 globalThis 에 보관한다.
 *
 * rotable(오프라인)과 같은 DB 서버를 쓰되, 이 앱은 DB_SCHEMA(기본 public_online) 스키마만 사용한다.
 * 어댑터 옵션 schema 가 search_path 를 그 스키마 하나로 고정하므로 rotable 의 public 테이블에는 접근하지 않는다.
 * (scripts/migrate.mjs 도 같은 규칙으로 연결한다. 환경변수 이름은 rotable 의 DB_* 와 같다.)
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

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

  const adapter = new PrismaPg(
    {
      host:     DB_HOST,
      port:     Number(DB_PORT ?? 5432),
      database: DB_DATABASE,
      user:     DB_USERNAME,
      password: DB_PASSWORD,
      max:      10,
      // Supabase 는 SSL 이 필요하다. DB_SSLMODE=disable 이면 끈다.
      ssl:      DB_SSLMODE === "disable" ? false : { rejectUnauthorized: false },
    },
    { schema: getSchema() },
  );

  return new PrismaClient({ adapter });
}

export const prisma: PrismaClient = (globalForPrisma.prisma ??= createClient());

/** 유니크 제약 위반(P2002)인가. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
