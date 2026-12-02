import "server-only";
import { Pool } from "pg";

/**
 * PostgreSQL 연결 풀. 개발 모드의 핫 리로드에서 풀이 여러 개 생기지 않도록 globalThis 에 보관한다.
 *
 * rotable(오프라인)과 같은 DB 서버를 쓰되, 이 앱은 DB_SCHEMA(기본 public_online) 스키마만 사용한다.
 * search_path 에 public 을 넣지 않으므로 rotable 의 public 테이블에는 접근하지 않는다.
 * (scripts/migrate.mjs 도 같은 규칙으로 연결한다. 환경변수 이름은 rotable 의 DB_* 와 같다.)
 */
const globalForPool = globalThis as unknown as { pgPool?: Pool };

export function getSchema(): string {
  const schema = process.env.DB_SCHEMA ?? "public_online";
  if (!/^[a-z_][a-z0-9_]*$/.test(schema) || schema === "public") {
    throw new Error("DB_SCHEMA 는 소문자·숫자·_ 만 쓸 수 있고 public 은 사용할 수 없습니다.");
  }

  return schema;
}

export function getPool(): Pool {
  if (!globalForPool.pgPool) {
    const { DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD, DB_SSLMODE } = process.env;
    if (!DB_HOST || !DB_DATABASE || !DB_USERNAME) {
      throw new Error("DB_HOST, DB_DATABASE, DB_USERNAME 환경변수가 필요합니다.");
    }

    const schema = getSchema();
    const pool   = new Pool({
      host:     DB_HOST,
      port:     Number(DB_PORT ?? 5432),
      database: DB_DATABASE,
      user:     DB_USERNAME,
      password: DB_PASSWORD,
      max:      10,
      // Supabase 는 SSL 이 필요하다. DB_SSLMODE=disable 이면 끈다.
      ssl:      DB_SSLMODE === "disable" ? false : { rejectUnauthorized: false },
    });

    // 연결마다 첫 쿼리로 search_path 를 고정한다. (세션 모드 풀러/직접 연결 기준)
    pool.on("connect", (client) => {
      client.query(`SET search_path TO "${schema}"`).catch(() => undefined);
    });

    globalForPool.pgPool = pool;
  }

  return globalForPool.pgPool;
}
