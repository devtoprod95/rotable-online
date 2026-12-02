// db/migrations/*.sql 을 파일명 순서로 실행한다. 이미 실행한 파일은 건너뛴다.
// 실행: npm run db:migrate  (DB_* 환경변수 필요, .env 는 --env-file 로 읽는다) — 실행은 사용자 승인 후에만 한다.
// rotable 과 같은 DB 를 쓰므로 DB_SCHEMA(기본 public_online) 스키마 안에서만 동작한다. public 은 건드리지 않는다.
import { readdir, readFile } from "node:fs/promises";
import { join }              from "node:path";
import pg                    from "pg";

const dir    = join(process.cwd(), "db", "migrations");
const env    = process.env;
const schema = env.DB_SCHEMA ?? "public_online";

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

try {
  // public 을 search_path 에 넣지 않는다. 이후 모든 CREATE/조회는 이 스키마에서만 일어난다.
  await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  await client.query(`SET search_path TO "${schema}"`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name        TEXT        PRIMARY KEY,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const done  = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (done.has(file)) {
      continue;
    }

    const sql = await readFile(join(dir, file), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`실행: ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }

  console.log("마이그레이션 완료");
} finally {
  await client.end();
}
