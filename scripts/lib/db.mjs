// 스크립트(마이그레이션·초기화) 공통 DB 접속. 앱의 src/shared/server/prisma.ts 와 같은 규칙을 쓴다.
// rotable 과 같은 DB 이므로 DB_SCHEMA(기본 public_online) 안에서만 동작하고, public 은 거부한다.
import pg from "pg";

export const env    = process.env;
export const schema = env.DB_SCHEMA ?? "public_online";

/** 접속 정보·스키마 이름을 확인하고, search_path 를 이 앱 스키마 하나로 고정한 클라이언트를 돌려준다. */
export async function connect({ createSchema = false } = {}) {
  if (!env.DB_HOST || !env.DB_DATABASE || !env.DB_USERNAME) {
    console.error("DB_HOST, DB_DATABASE, DB_USERNAME 환경변수가 필요합니다.");
    process.exit(1);
  }
  if (!/^[a-z_][a-z0-9_]*$/.test(schema) || schema === "public") {
    console.error("DB_SCHEMA 는 소문자·숫자·_ 만 쓸 수 있고 public 은 사용할 수 없습니다.");
    process.exit(1);
  }

  const client = new pg.Client({
    host:     env.DB_HOST,
    port:     Number(env.DB_PORT ?? 5432),
    database: env.DB_DATABASE,
    user:     env.DB_USERNAME,
    password: env.DB_PASSWORD,
    ssl:      env.DB_SSLMODE === "disable" ? false : { rejectUnauthorized: false },
  });
  await client.connect();

  if (createSchema) {
    await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  }
  // public 을 search_path 에 넣지 않는다. 이후 모든 쿼리는 이 스키마에서만 일어난다.
  await client.query(`SET search_path TO "${schema}"`);

  return client;
}
