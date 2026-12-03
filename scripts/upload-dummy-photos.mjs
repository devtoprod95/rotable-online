// 더미 회원 사진(storage/dummy-photos/male, female)을 Firebase 공용 경로에 한 번 올린다. 개발·운영이 같은 사진을 함께 쓴다.
// 실행: npm run dummy:upload   (PHOTO_STORAGE=firebase 설정 · FIREBASE_STORAGE_BUCKET · FIREBASE_SERVICE_ACCOUNT 필요, .env 는 --env-file 로 읽는다)
// 올리는 곳: gs://버킷/rotable-online/shared/dummy-photos/{male|female}/년/월/00000000000_{face|style}_고유값.확장자
//   - 경로 끝부분은 앱이 만드는 사진 경로 형식과 같아야 읽을 수 있다(src/server/storage/photo-storage.ts 의 TAIL).
//   - 이 경로는 환경별 경로(rotable-online/dev|prod) 밖이라 회원 삭제·초기화(reset-members)가 지우지 않는다.
// 이미 올린 파일(원래 파일명이 같은 것)은 건너뛴다. 사진을 바꾸려면 Firebase 콘솔에서 그 폴더를 지우고 다시 실행한다.
import { randomUUID }         from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { extname, join }      from "node:path";

const env     = process.env;
const root    = env.DUMMY_PHOTO_DIR ?? "./storage/dummy-photos";
const shared  = "rotable-online/shared/dummy-photos"; // src/server/storage/photo-storage.ts 의 SHARED_DUMMY_PREFIX 와 같다
const MIME    = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const EXT     = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

if (!env.FIREBASE_STORAGE_BUCKET || !env.FIREBASE_SERVICE_ACCOUNT) {
  console.error("FIREBASE_STORAGE_BUCKET 과 FIREBASE_SERVICE_ACCOUNT 가 필요합니다.");
  process.exit(1);
}

const { Storage } = await import("@google-cloud/storage");
const raw         = env.FIREBASE_SERVICE_ACCOUNT;
const key         = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
const bucketName  = env.FIREBASE_STORAGE_BUCKET.replace(/^gs:\/\//, "").replace(/\/$/, "");
const bucket      = new Storage({ projectId: key.project_id, credentials: { client_email: key.client_email, private_key: key.private_key } }).bucket(bucketName);
const now         = new Date();
const yearMonth   = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;

for (const gender of ["male", "female"]) {
  const dir      = join(root, gender);
  const names    = (await readdir(dir).catch(() => [])).filter((name) => MIME[extname(name).toLowerCase()]).sort();
  const [exists] = await bucket.getFiles({ prefix: `${shared}/${gender}/` });
  const done     = new Set(exists.map((file) => file.metadata.metadata?.originalName));
  let uploaded   = 0;

  for (const name of names) {
    if (done.has(name)) {
      continue;
    }

    const mime = MIME[extname(name).toLowerCase()];
    const kind = name.toLowerCase().startsWith("style") ? "style" : "face";
    const path = `${shared}/${gender}/${yearMonth}/00000000000_${kind}_${randomUUID()}.${EXT[mime]}`;

    await bucket.file(path).save(await readFile(join(dir, name)), { contentType: mime, resumable: false, metadata: { metadata: { originalName: name } } });
    uploaded++;
  }

  console.log(`${gender}: ${uploaded}장 올림, ${names.length - uploaded}장은 이미 있음 (gs://${bucketName}/${shared}/${gender}/)`);
}
