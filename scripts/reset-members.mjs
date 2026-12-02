// 회원 데이터를 모두 지운다. (rotable 의 artisan 명령처럼 쓰는 개발·테스트용 초기화)
// 실행: npm run db:reset-members          -> 지울 건수를 보여주고, 스키마 이름을 직접 입력해야 진행한다.
//       npm run db:reset-members -- --yes -> 확인 없이 진행 (자동화용)
//
// 지우는 것: member_accounts 와 여기에 연결된 member_profiles·member_photos·member_sessions·member_consents (FK CASCADE),
//            그리고 업로드된 사진 파일(PHOTO_STORAGE=local 이면 UPLOAD_DIR, s3 이면 S3_PREFIX 아래).
// 지우지 않는 것: 테이블 구조, schema_migrations(마이그레이션 기록), public 스키마(rotable).
// 운영(NODE_ENV=production)에서는 --force-production 없이는 실행되지 않는다. 되돌릴 수 없다.
import { unlink }               from "node:fs/promises";
import { join, resolve }        from "node:path";
import { createInterface }      from "node:readline/promises";
import { connect, env, schema } from "./lib/db.mjs";

const args = new Set(process.argv.slice(2));

if (env.NODE_ENV === "production" && !args.has("--force-production")) {
  console.error("운영 환경(NODE_ENV=production)에서는 실행하지 않습니다. 정말 필요하면 --force-production 을 붙이세요.");
  process.exit(1);
}

const client = await connect();

try {
  const counts = (await client.query(`
    SELECT (SELECT count(*) FROM member_accounts) AS accounts,
           (SELECT count(*) FROM member_photos)   AS photos,
           (SELECT count(*) FROM member_sessions) AS sessions
  `)).rows[0];

  console.log(`DB ${env.DB_HOST} / 스키마 "${schema}"`);
  console.log(`  회원 ${counts.accounts}명, 사진 ${counts.photos}장, 로그인 세션 ${counts.sessions}개를 지웁니다.`);
  console.log(`  사진 파일 저장소: ${env.PHOTO_STORAGE === "s3" ? `S3 ${env.AWS_BUCKET}` : `local ${resolve(env.UPLOAD_DIR ?? "./storage/uploads")}`}`);

  if (!args.has("--yes")) {
    const rl     = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(`계속하려면 스키마 이름(${schema})을 입력하세요: `);
    rl.close();
    if (answer.trim() !== schema) {
      console.log("취소했습니다. 아무것도 지우지 않았습니다.");
      process.exit(0);
    }
  }

  // 파일 위치(file_key)는 DB 에만 있으므로 지우기 전에 먼저 읽어 둔다.
  const fileKeys = (await client.query("SELECT file_key FROM member_photos")).rows.map((r) => r.file_key);

  await client.query("BEGIN");
  // member_accounts 를 비우면 FK(ON DELETE CASCADE)로 연결된 회원 테이블도 함께 비워진다. id 번호도 1부터 다시 시작한다.
  await client.query("TRUNCATE member_accounts RESTART IDENTITY CASCADE");
  await client.query("COMMIT");
  console.log("회원 데이터를 모두 지웠습니다.");

  const failed = await deleteFiles(fileKeys);
  console.log(`사진 파일 ${fileKeys.length - failed}개를 지웠습니다.${failed > 0 ? ` (${failed}개는 이미 없거나 지우지 못함)` : ""}`);
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}

/** 사진 파일을 지우고, 지우지 못한 개수를 돌려준다. DB 는 이미 비웠으므로 파일 삭제 실패는 경고만 한다. */
async function deleteFiles(fileKeys) {
  if (fileKeys.length === 0) {
    return 0;
  }

  if (env.PHOTO_STORAGE === "s3") {
    const { DeleteObjectsCommand, S3Client } = await import("@aws-sdk/client-s3");
    const s3     = new S3Client({ region: env.AWS_DEFAULT_REGION ?? "ap-northeast-2" });
    const prefix = env.S3_PREFIX ?? "rotable-online/members";
    let failed   = 0;

    for (let i = 0; i < fileKeys.length; i += 1000) {
      const objects = fileKeys.slice(i, i + 1000).map((key) => ({ Key: `${prefix}/${key}` }));
      const result  = await s3.send(new DeleteObjectsCommand({ Bucket: env.AWS_BUCKET, Delete: { Objects: objects } }));
      failed += result.Errors?.length ?? 0;
    }

    return failed;
  }

  const dir     = resolve(env.UPLOAD_DIR ?? "./storage/uploads");
  const results = await Promise.allSettled(fileKeys.map((key) => unlink(join(dir, key))));

  return results.filter((r) => r.status === "rejected").length;
}
