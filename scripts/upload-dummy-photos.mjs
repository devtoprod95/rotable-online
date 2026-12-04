// 더미 회원 사진(storage/dummy-photos/male, female)을 Firebase 공용 경로에 올린다. 개발·운영이 같은 사진을 함께 쓴다.
// 실행: npm run dummy:upload   (FIREBASE_STORAGE_BUCKET · FIREBASE_SERVICE_ACCOUNT 필요, .env 는 --env-file 로 읽는다)
// 올리는 곳: gs://버킷/rotable-online/shared/dummy-photos/{male|female}/{face|style}_번호.확장자 (로컬 파일명 그대로, 날짜 폴더 없음)
//   - 파일명은 face_ 또는 style_ 로 시작하고 번호가 붙어야 한다(src/features/member/server/photo-storage.ts 의 SHARED_DUMMY_PATH).
//   - 이 경로는 환경별 경로(rotable-online/dev|prod) 밖이라 회원 삭제·초기화(reset-members)가 지우지 않는다.
// 같은 이름의 파일이 이미 있으면 덮어쓴다(사진을 바꾸려면 로컬 파일을 바꾸고 다시 실행한다).
import { readdir, readFile } from "node:fs/promises";
import { extname, join }     from "node:path";

const env    = process.env;
const root   = env.DUMMY_PHOTO_DIR ?? "./storage/dummy-photos";
const shared = "rotable-online/shared/dummy-photos"; // src/features/member/server/photo-storage.ts 의 SHARED_DUMMY_PREFIX 와 같다
const MIME   = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const NAME   = /^(face|style)_\d{1,4}\.(jpg|png|webp)$/;

if (!env.FIREBASE_STORAGE_BUCKET || !env.FIREBASE_SERVICE_ACCOUNT) {
  console.error("FIREBASE_STORAGE_BUCKET 과 FIREBASE_SERVICE_ACCOUNT 가 필요합니다.");
  process.exit(1);
}

const { Storage } = await import("@google-cloud/storage");
const { JWT }     = await import("google-auth-library");
const raw         = env.FIREBASE_SERVICE_ACCOUNT;
const key         = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
const bucketName  = env.FIREBASE_STORAGE_BUCKET.replace(/^gs:\/\//, "").replace(/\/$/, "");
const bucket      = new Storage({ projectId: key.project_id, authClient: new JWT({ email: key.client_email, key: key.private_key, scopes: ["https://www.googleapis.com/auth/devstorage.full_control"] }) }).bucket(bucketName);

for (const gender of ["male", "female"]) {
  const names   = (await readdir(join(root, gender)).catch(() => [])).filter((name) => NAME.test(name)).sort();
  const skipped = (await readdir(join(root, gender)).catch(() => [])).filter((name) => !NAME.test(name));

  for (const name of names) {
    await bucket.file(`${shared}/${gender}/${name}`).save(await readFile(join(root, gender, name)), { contentType: MIME[extname(name).toLowerCase()], resumable: false });
  }

  console.log(`${gender}: ${names.length}장 올림 (gs://${bucketName}/${shared}/${gender}/)${skipped.length > 0 ? ` · 이름 형식이 달라 건너뜀: ${skipped.join(", ")}` : ""}`);
}
