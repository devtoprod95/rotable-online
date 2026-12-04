import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { PhotoKind } from "@/features/member/domain/member-options";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Storage } from "@google-cloud/storage";
import { JWT } from "google-auth-library";

export type PhotoMime = "image/jpeg" | "image/png" | "image/webp";

const EXTENSIONS: Record<PhotoMime, string> = {
  "image/jpeg": "jpg",
  "image/png":  "png",
  "image/webp": "webp",
};

/**
 * 저장소 선택: PHOTO_STORAGE=local(개발, UPLOAD_DIR) | s3(AWS) | firebase(Cloud Storage for Firebase).
 * Railway 컨테이너 디스크는 배포마다 사라지므로 운영에서는 s3 나 firebase 를 쓴다.
 * s3 자격 증명은 rotable 과 같은 AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY 환경변수를 SDK 가 읽는다.
 * firebase 는 서비스 계정 키(FIREBASE_SERVICE_ACCOUNT)로 서버에서만 접근한다. 사진은 로그인·권한을 확인하는 /api/photos/[id] 로만 내려준다.
 */
const isS3Storage       = (): boolean => process.env.PHOTO_STORAGE === "s3";
const isFirebaseStorage = (): boolean => process.env.PHOTO_STORAGE === "firebase";

let firebaseStorage: Storage | undefined;

/** Firebase(GCS) 클라이언트. 서비스 계정 키(FIREBASE_SERVICE_ACCOUNT: JSON 또는 그것을 base64 로 인코딩한 값)가 필요하다. */
function firebaseClient(): Storage {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("Firebase 사진에 접근하려면 FIREBASE_SERVICE_ACCOUNT 가 필요합니다.");
  }

  if (firebaseStorage === undefined) {
    const key       = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8")) as { project_id: string; client_email: string; private_key: string };
    // credentials 옵션은 google-auth-library 에서 지원 종료 예정이라 경고가 뜬다. 서비스 계정 인증 객체(JWT)를 직접 만들어 넘긴다.
    const auth      = new JWT({ email: key.client_email, key: key.private_key, scopes: ["https://www.googleapis.com/auth/devstorage.full_control"] });
    firebaseStorage = new Storage({ projectId: key.project_id, authClient: auth });
  }

  return firebaseStorage;
}

/** 새 사진을 올릴 버킷 이름(FIREBASE_STORAGE_BUCKET. 콘솔에 보이는 gs://버킷이름 형태로 넣어도 된다). */
function firebaseBucketName(): string {
  const bucket = process.env.FIREBASE_STORAGE_BUCKET;
  if (!bucket) {
    throw new Error("PHOTO_STORAGE=firebase 이면 FIREBASE_STORAGE_BUCKET 이 필요합니다.");
  }

  return bucket.replace(/^gs:\/\//, "").replace(/\/$/, "");
}

/**
 * 어느 환경의 파일인지: APP_ENV(dev|prod)가 있으면 그 값, 없으면 NODE_ENV 로 정한다(운영 빌드·Railway 는 prod, 개발 서버는 dev).
 * 개발과 운영이 같은 버킷을 써도 경로가 달라 파일이 섞이지 않는다. scripts/reset-members.mjs 가 같은 규칙을 쓴다.
 */
const appEnv         = (): string => process.env.APP_ENV ?? (process.env.NODE_ENV === "production" ? "prod" : "dev");
const firebasePrefix = (): string => process.env.FIREBASE_PREFIX ?? `rotable-online/${appEnv()}`;
const firebaseKey    = (fileKey: string): string => `${firebasePrefix()}/${fileKey}`;

/**
 * 더미 회원 사진의 공용 경로(개발·운영이 같이 쓴다). scripts/upload-dummy-photos.mjs 가 한 번 올리고, 더미 회원은 이 파일의 위치만 가리킨다.
 * 환경별 경로(firebasePrefix) 밖이라 회원 삭제·초기화가 지우지 않는다(deletePhotos 가 이 경로를 건너뛴다).
 */
const SHARED_DUMMY_PREFIX = "rotable-online/shared/dummy-photos";

/** 공용 더미 사진의 경로 형식: rotable-online/shared/dummy-photos/{male|female}/{face|style}_번호.확장자 (날짜 폴더 없이 성별까지만). */
const SHARED_DUMMY_PATH = /^rotable-online\/shared\/dummy-photos\/(male|female)\/(face|style)_\d{1,4}\.(jpg|png|webp)$/;

export interface SharedDummyPhoto {
  kind:      "face" | "style";
  fileKey:   string; // gs://버킷/rotable-online/shared/dummy-photos/…
  mime:      PhotoMime;
  sizeBytes: number;
}

const sharedDummyCache = new Map<string, SharedDummyPhoto[]>();

/** Firebase 공용 경로의 더미 사진 목록(성별별). Firebase 를 쓰지 않거나 아직 올리지 않았으면 빈 배열. 서버가 켜져 있는 동안 기억해 둔다. */
export async function listSharedDummyPhotos(gender: "male" | "female"): Promise<SharedDummyPhoto[]> {
  if (!isFirebaseStorage()) {
    return [];
  }

  const cached = sharedDummyCache.get(gender);
  if (cached !== undefined && cached.length > 0) {
    return cached;
  }

  const bucket  = firebaseBucketName();
  const [files] = await firebaseClient().bucket(bucket).getFiles({ prefix: `${SHARED_DUMMY_PREFIX}/${gender}/` });
  const photos  = files.flatMap((file): SharedDummyPhoto[] => {
    const match = SHARED_DUMMY_PATH.exec(file.name);
    const mime  = file.metadata.contentType as PhotoMime | undefined;

    return match && mime && mime in EXTENSIONS ? [{ kind: match[2] as "face" | "style", fileKey: `gs://${bucket}/${file.name}`, mime, sizeBytes: Number(file.metadata.size ?? 0) }] : [];
  });

  sharedDummyCache.set(gender, photos);

  return photos;
}

let s3Client: S3Client | undefined;

function s3(): { client: S3Client; bucket: string } {
  const bucket = process.env.AWS_BUCKET;
  if (!bucket) {
    throw new Error("PHOTO_STORAGE=s3 이면 AWS_BUCKET 이 필요합니다.");
  }

  s3Client ??= new S3Client({ region: process.env.AWS_DEFAULT_REGION ?? "ap-northeast-2" });

  return { client: s3Client, bucket };
}

/** 같은 버킷을 다른 서비스와 나눠 쓰므로 이 앱의 파일은 항상 이 prefix 아래에 둔다. */
const s3Prefix = (): string => process.env.S3_PREFIX ?? "rotable-online/members";
const s3Key    = (fileKey: string): string => `${s3Prefix()}/${fileKey}`;

/** 전체 위치의 끝부분(년/월/번호_종류_고유값.확장자)은 이 앱이 만든 형식이어야 한다. */
const TAIL = /(^|\/)\d{4}\/\d{2}\/\d{10,11}_(face|style|id|job)_[0-9a-f-]{36}\.(jpg|png|webp)$/;

function uploadDir(): string {
  return resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./storage/uploads");
}

/** 파일 앞부분(매직 바이트)으로 실제 이미지 형식을 판별한다. 클라이언트가 보낸 type 은 믿지 않는다. */
export function detectImageMime(bytes: Uint8Array): PhotoMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }

  const isRiff = bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";

  return isRiff ? "image/webp" : null;
}

/**
 * 사진을 저장하고 file_key 를 돌려준다. file_key 는 member_photos.file_key 에만 기록한다.
 * 저장 위치(UPLOAD_DIR, S3 prefix, 또는 Firebase prefix 아래): 년도/월/휴대폰번호_사진타입_파일명 (예: 2026/12/01012345678_face_<고유값>.jpg).
 * 파일명은 같은 사람이 같은 종류를 여러 장 올려도 겹치지 않게 무작위 고유값을 쓴다.
 */
export async function savePhoto(bytes: Uint8Array, mime: PhotoMime, owner: { phone: string; kind: PhotoKind }): Promise<string> {
  const now     = new Date();
  const year    = String(now.getFullYear());
  const month   = String(now.getMonth() + 1).padStart(2, "0");
  const fileKey = `${year}/${month}/${owner.phone}_${owner.kind}_${randomUUID()}.${EXTENSIONS[mime]}`;

  if (isS3Storage()) {
    const { client, bucket } = s3();
    await client.send(new PutObjectCommand({
      Bucket:      bucket,
      Key:         s3Key(fileKey),
      Body:        bytes,
      ContentType: mime,
    }));

    return `s3://${bucket}/${s3Key(fileKey)}`;
  }

  if (isFirebaseStorage()) {
    const bucket = firebaseBucketName();
    await firebaseClient().bucket(bucket).file(firebaseKey(fileKey)).save(Buffer.from(bytes), { contentType: mime, resumable: false });

    return `gs://${bucket}/${firebaseKey(fileKey)}`;
  }

  await mkdir(/*turbopackIgnore: true*/ dirname(localPath(fileKey)), { recursive: true });
  await writeFile(localPath(fileKey), bytes, { flag: "wx" });

  return fileKey;
}

export async function readPhoto(fileKey: string): Promise<Uint8Array> {
  const location = parseLocation(fileKey);

  // 전체 위치(gs://·s3://)가 저장된 사진은 지금 환경이 무엇이든 그 위치에서 읽는다(개발에서 운영 사진을 볼 수 있다).
  if (location !== null) {
    if (location.scheme === "gs") {
      const [contents] = await firebaseClient().bucket(location.bucket).file(location.object).download();

      return contents;
    }

    const { client } = s3();
    const output     = await client.send(new GetObjectCommand({ Bucket: location.bucket, Key: location.object }));

    return output.Body!.transformToByteArray();
  }

  assertFileKey(fileKey);

  if (isS3Storage()) {
    const { client, bucket } = s3();
    const output = await client.send(new GetObjectCommand({ Bucket: bucket, Key: s3Key(fileKey) }));

    return output.Body!.transformToByteArray();
  }

  if (isFirebaseStorage()) {
    const [contents] = await firebaseClient().bucket(firebaseBucketName()).file(firebaseKey(fileKey)).download();

    return contents;
  }

  return readFile(localPath(fileKey));
}

/**
 * 사진을 지운다. 지금 환경의 저장 위치(버킷·경로 prefix)에 있는 파일만 지운다.
 * 다른 환경(예: 개발에서 본 운영 사진)의 파일은 읽기만 하고 지우지 않는다(건너뛴다).
 */
export async function deletePhotos(fileKeys: string[]): Promise<void> {
  await Promise.all(fileKeys.map(async (key) => {
    const location = parseLocation(key);

    if (location !== null) {
      // 더미 회원 공용 사진은 여러 더미 회원·개발과 운영이 같이 쓰므로 지우지 않는다.
      if (location.object.startsWith(`${SHARED_DUMMY_PREFIX}/`)) {
        return;
      }

      if (location.scheme === "gs" && isFirebaseStorage() && location.bucket === firebaseBucketName() && location.object.startsWith(`${firebasePrefix()}/`)) {
        await firebaseClient().bucket(location.bucket).file(location.object).delete({ ignoreNotFound: true }).catch(() => undefined);
      } else if (location.scheme === "s3" && isS3Storage() && location.bucket === s3().bucket && location.object.startsWith(`${s3Prefix()}/`)) {
        const { client } = s3();
        await client.send(new DeleteObjectCommand({ Bucket: location.bucket, Key: location.object })).catch(() => undefined);
      }

      return;
    }

    assertFileKey(key);

    if (isS3Storage()) {
      const { client, bucket } = s3();
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: s3Key(key) })).catch(() => undefined);

      return;
    }

    if (isFirebaseStorage()) {
      await firebaseClient().bucket(firebaseBucketName()).file(firebaseKey(key)).delete({ ignoreNotFound: true }).catch(() => undefined);

      return;
    }

    await unlink(/*turbopackIgnore: true*/ localPath(key)).catch(() => undefined);
  }));
}

/** DB 에 저장되는 전체 위치. gs://버킷/경로 (Firebase) 또는 s3://버킷/경로 (S3). 로컬 저장은 상대 경로(file_key)만 저장한다. */
function parseLocation(fileKey: string): { scheme: "gs" | "s3"; bucket: string; object: string } | null {
  const match = /^(gs|s3):\/\/([a-z0-9][a-z0-9._-]{2,221})\/(.+)$/.exec(fileKey);
  if (match === null) {
    return null;
  }

  const object = match[3];
  if (object.includes("..") || object.startsWith("/") || !(TAIL.test(object) || SHARED_DUMMY_PATH.test(object))) {
    throw new Error("잘못된 file_key");
  }

  return { scheme: match[1] as "gs" | "s3", bucket: match[2], object };
}

/**
 * file_key 가 이 앱이 만든 형식이 아니면(경로 조작 등) 거부한다.
 * 현재 형식: 년도/월/휴대폰번호_사진타입_고유값.확장자. 예전에 저장한 사진은 고유값.확장자 형식이라 그것도 허용한다.
 */
function assertFileKey(fileKey: string): void {
  const legacy  = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;
  const current = /^\d{4}\/\d{2}\/\d{10,11}_(face|style|id|job)_[0-9a-f-]{36}\.(jpg|png|webp)$/;

  if (!legacy.test(fileKey) && !current.test(fileKey)) {
    throw new Error("잘못된 file_key");
  }
}

function localPath(fileKey: string): string {
  return join(/*turbopackIgnore: true*/ uploadDir(), fileKey);
}
