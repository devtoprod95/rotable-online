/**
 * 테스트 시작 전에 한 번 실행된다(vitest globalSetup).
 * 테스트 전용 스키마(TEST_SCHEMA)를 만들고, 아직 적용하지 않은 마이그레이션(db/migrations)을 그 스키마에만 적용한다.
 * 개발 스키마·rotable 의 public 은 건드리지 않는다.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { TEST_SCHEMA } from "./constants";

export default async function setup() {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }

  const { DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD, DB_SSLMODE } = process.env;
  if (!DB_HOST || !DB_DATABASE || !DB_USERNAME) {
    throw new Error("기능 테스트에는 DB_HOST, DB_DATABASE, DB_USERNAME 환경변수(.env)가 필요해요.");
  }
  if ((TEST_SCHEMA as string) === "public" || (TEST_SCHEMA as string) === "public_online") {
    throw new Error("테스트 스키마는 개발·운영 스키마와 달라야 해요.");
  }

  const client = new pg.Client({
    host:     DB_HOST,
    port:     Number(DB_PORT ?? 5432),
    database: DB_DATABASE,
    user:     DB_USERNAME,
    password: DB_PASSWORD,
    ssl:      DB_SSLMODE === "disable" ? false : { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    await client.query(`CREATE SCHEMA IF NOT EXISTS "${TEST_SCHEMA}"`);
    await client.query(`SET search_path TO "${TEST_SCHEMA}"`);
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, executed_at TIMESTAMPTZ NOT NULL DEFAULT now())");

    const done  = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
    const dir   = join(process.cwd(), "db", "migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (done.has(file)) {
        continue;
      }

      await client.query("BEGIN");
      try {
        await client.query(readFileSync(join(dir, file), "utf8"));
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`테스트 스키마에 ${file} 을 적용하지 못했어요: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  } finally {
    await client.end();
  }
}
