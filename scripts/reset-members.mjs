// 회원 데이터를 모두 지운다. (rotable 의 artisan 명령처럼 쓰는 개발·테스트용 초기화)
// 실행: npm run db:reset-members          -> 지울 건수를 보여주고, 스키마 이름을 직접 입력해야 진행한다.
//       npm run db:reset-members -- --yes -> 확인 없이 진행 (자동화용)
//       npm run db:reset-members -- --yes --force-production
//
// 지우는 것: member_accounts 와 여기에 연결된 member_profiles·member_photos·member_sessions·member_consents (FK CASCADE),
//            주문(payment_tickets)·지급(payment_purchases)·환불(payment_refunds)·소개(match_introductions)·점수(match_score_entries)·탈퇴 보관(member_withdrawals) (모두 회원을 가리키는 FK 라 함께 지운다. 아래 TRUNCATE 에 주문·지급·환불은 이름을 적어 둔다),
//            그리고 업로드된 사진 파일(PHOTO_STORAGE=local 이면 UPLOAD_DIR, s3 이면 S3_PREFIX, firebase 이면 rotable-online/dev|prod 아래).
// 지우지 않는 것: 테이블 구조, schema_migrations(마이그레이션 기록), 이용권 종류(ticket_plans)·결제 설정, 관리자 계정, public 스키마(rotable).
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
           (SELECT count(*) FROM member_sessions) AS sessions,
           (SELECT count(*) FROM payment_tickets)  AS orders,
           (SELECT count(*) FROM payment_purchases)  AS grants
  `)).rows[0];

  console.log(`DB ${env.DB_HOST} / 스키마 "${schema}"`);
  console.log(`  회원 ${counts.accounts}명, 사진 ${counts.photos}장, 로그인 세션 ${counts.sessions}개, 이용권 ${counts.orders}건, 결제 ${counts.grants}건을 지웁니다.`);
  console.log(`  사진 파일 저장소: ${env.PHOTO_STORAGE === "s3" ? `S3 ${env.AWS_BUCKET}` : env.PHOTO_STORAGE === "firebase" ? `Firebase ${firebaseBucketName()} / ${firebasePrefix()}` : `local ${resolve(env.UPLOAD_DIR ?? "./storage/uploads")}`}`);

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
  // member_accounts 를 비우면 CASCADE 로 회원을 가리키는 모든 테이블(회원 하위·소개·점수·탈퇴 보관·주문·지급·환불)이 함께 비워진다.
  // 주문 목록은 이름을 적어 두어 CASCADE 가 없어도 지워지게 한다. id 번호도 1부터 다시 시작한다.
  await client.query("TRUNCATE member_accounts, payment_tickets, payment_purchases, payment_refunds RESTART IDENTITY CASCADE");
  await client.query("COMMIT");
  console.log("회원 데이터를 모두 지웠습니다.");

  const { targets, failed } = await deleteFiles(fileKeys);
  const skipped             = fileKeys.length - targets; // 다른 환경의 사진·더미 공용 사진(rotable-online/shared/dummy-photos)은 지우지 않는다
  console.log(`사진 파일 ${targets - failed}개를 지웠습니다.${failed > 0 ? ` (${failed}개는 이미 없거나 지우지 못함)` : ""}${skipped > 0 ? ` 공용·다른 환경 사진 ${skipped}개는 그대로 두었습니다.` : ""}`);
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}

/** Firebase 버킷 이름(gs:// 는 뗀다)과 경로. 경로 규칙은 src/features/member/server/photo-storage.ts 와 같다(환경별 dev|prod). */
function firebaseBucketName() {
  return (env.FIREBASE_STORAGE_BUCKET ?? "").replace(/^gs:\/\//, "").replace(/\/$/, "");
}

function firebasePrefix() {
  return env.FIREBASE_PREFIX ?? `rotable-online/${env.APP_ENV ?? (env.NODE_ENV === "production" ? "prod" : "dev")}`;
}

/** 사진 파일을 지운다. targets = 지울 대상(지금 환경의 파일) 수, failed = 지우지 못한 수. DB 는 이미 비웠으므로 파일 삭제 실패는 경고만 한다. */
async function deleteFiles(fileKeys) {
  if (fileKeys.length === 0) {
    return { targets: 0, failed: 0 };
  }

  // file_key 는 전체 위치(gs://버킷/경로, s3://버킷/경로)이거나 예전 상대 경로다. 지금 환경의 저장 위치에 있는 파일만 지운다(다른 환경 파일은 건너뛴다).
  if (env.PHOTO_STORAGE === "s3") {
    const { DeleteObjectsCommand, S3Client } = await import("@aws-sdk/client-s3");
    const s3     = new S3Client({ region: env.AWS_DEFAULT_REGION ?? "ap-northeast-2" });
    const prefix = env.S3_PREFIX ?? "rotable-online/members";
    const mine   = fileKeys.flatMap((key) => {
      const full = /^s3:\/\/([^/]+)\/(.+)$/.exec(key);

      return full === null ? [`${prefix}/${key}`] : full[1] === env.AWS_BUCKET && full[2].startsWith(`${prefix}/`) ? [full[2]] : [];
    });
    let failed   = 0;

    for (let i = 0; i < mine.length; i += 1000) {
      const objects = mine.slice(i, i + 1000).map((key) => ({ Key: key }));
      const result  = await s3.send(new DeleteObjectsCommand({ Bucket: env.AWS_BUCKET, Delete: { Objects: objects } }));
      failed += result.Errors?.length ?? 0;
    }

    return { targets: mine.length, failed };
  }

  if (env.PHOTO_STORAGE === "firebase") {
    const { Storage } = await import("@google-cloud/storage");
    const { JWT }     = await import("google-auth-library");
    const raw         = env.FIREBASE_SERVICE_ACCOUNT ?? "";
    const key         = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
    const bucket      = new Storage({ projectId: key.project_id, authClient: new JWT({ email: key.client_email, key: key.private_key, scopes: ["https://www.googleapis.com/auth/devstorage.full_control"] }) }).bucket(firebaseBucketName());
    const objects     = fileKeys.flatMap((key) => {
      const full = /^gs:\/\/([^/]+)\/(.+)$/.exec(key);

      // 더미 회원 공용 사진(rotable-online/shared/dummy-photos)은 환경별 경로 밖이라 여기서 걸러진다(지우지 않는다).
      return full === null ? [`${firebasePrefix()}/${key}`] : full[1] === firebaseBucketName() && full[2].startsWith(`${firebasePrefix()}/`) ? [full[2]] : [];
    });
    const results     = await Promise.allSettled(objects.map((object) => bucket.file(object).delete({ ignoreNotFound: true })));

    return { targets: objects.length, failed: results.filter((r) => r.status === "rejected").length };
  }

  const dir     = resolve(env.UPLOAD_DIR ?? "./storage/uploads");
  const results = await Promise.allSettled(fileKeys.map((key) => unlink(join(dir, key))));

  return { targets: fileKeys.length, failed: results.filter((r) => r.status === "rejected").length };
}
