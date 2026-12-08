// 테스트 프로세스마다 먼저 실행된다(vitest setupFiles). 접속 정보는 .env 에서 읽고, 스키마는 항상 테스트 전용으로 고정한다.
import { existsSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TEST_SCHEMA } from "./constants";

if (existsSync(".env")) {
  process.loadEnvFile(".env"); // 이미 있는 환경변수는 덮어쓰지 않는다
}

process.env.DB_SCHEMA     = TEST_SCHEMA;                                              // .env 의 DB_SCHEMA(개발 스키마)를 쓰지 않는다
process.env.PHOTO_STORAGE = "local";
process.env.UPLOAD_DIR    = mkdtempSync(join(tmpdir(), "rotable-test-uploads-"));
