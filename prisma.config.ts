import { defineConfig } from "prisma/config";

/**
 * Prisma CLI 설정. 앱은 코드(src/shared/server/prisma.ts)가 DB_* 로 직접 연결하므로 `prisma generate` 에는 연결 정보가 필요 없다.
 * `prisma db pull --print` 처럼 DB 를 읽는 명령에만 DB_* 로 만든 URL 을 쓴다. (`prisma migrate`·`db push` 는 쓰지 않는다)
 * 실행: npm run prisma -- <명령>  (.env 를 읽는다)
 */
const { DB_HOST, DB_PORT = "5432", DB_DATABASE, DB_USERNAME, DB_PASSWORD = "", DB_SSLMODE = "require", DB_SCHEMA = "public_online" } = process.env;

const url =
  DB_HOST && DB_DATABASE && DB_USERNAME
    ? `postgresql://${encodeURIComponent(DB_USERNAME)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${DB_DATABASE}?sslmode=${DB_SSLMODE}&schema=${DB_SCHEMA}`
    : undefined;

export default defineConfig({
  schema: "prisma/schema.prisma",
  ...(url ? { datasource: { url } } : {}),
});
