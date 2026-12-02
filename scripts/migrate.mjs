// db/migrations/*.sql 을 파일명 순서로 실행한다. 이미 실행한 파일은 건너뛴다.
// 실행: npm run db:migrate  (DB_* 환경변수 필요, .env 는 --env-file 로 읽는다) — 실행은 사용자 승인 후에만 한다.
// rotable 과 같은 DB 를 쓰므로 DB_SCHEMA(기본 public_online) 스키마 안에서만 동작한다. public 은 건드리지 않는다.
import { readdir, readFile } from "node:fs/promises";
import { join }              from "node:path";
import { connect }           from "./lib/db.mjs";

const dir    = join(process.cwd(), "db", "migrations");
const client = await connect({ createSchema: true });

try {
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
