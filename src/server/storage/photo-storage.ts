import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { PhotoKind } from "@/domain/member-options";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export type PhotoMime = "image/jpeg" | "image/png" | "image/webp";

const EXTENSIONS: Record<PhotoMime, string> = {
  "image/jpeg": "jpg",
  "image/png":  "png",
  "image/webp": "webp",
};

/**
 * 저장소 선택: PHOTO_STORAGE=local(개발, UPLOAD_DIR) | s3(운영/Railway).
 * Railway 컨테이너 디스크는 배포마다 사라지므로 운영에서는 s3 를 쓴다.
 * 자격 증명은 rotable 과 같은 AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY 환경변수를 SDK 가 읽는다.
 */
const isS3Storage = (): boolean => process.env.PHOTO_STORAGE === "s3";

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
const s3Key = (fileKey: string): string => `${process.env.S3_PREFIX ?? "rotable-online/members"}/${fileKey}`;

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
 * 저장 위치(UPLOAD_DIR 또는 S3 prefix 아래): 년도/월/휴대폰번호_사진타입_파일명 (예: 2026/12/01012345678_face_<고유값>.jpg).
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

    return fileKey;
  }

  await mkdir(/*turbopackIgnore: true*/ dirname(localPath(fileKey)), { recursive: true });
  await writeFile(localPath(fileKey), bytes, { flag: "wx" });

  return fileKey;
}

export async function readPhoto(fileKey: string): Promise<Uint8Array> {
  assertFileKey(fileKey);

  if (isS3Storage()) {
    const { client, bucket } = s3();
    const output = await client.send(new GetObjectCommand({ Bucket: bucket, Key: s3Key(fileKey) }));

    return output.Body!.transformToByteArray();
  }

  return readFile(localPath(fileKey));
}

export async function deletePhotos(fileKeys: string[]): Promise<void> {
  await Promise.all(fileKeys.map(async (key) => {
    assertFileKey(key);

    if (isS3Storage()) {
      const { client, bucket } = s3();
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: s3Key(key) })).catch(() => undefined);

      return;
    }

    await unlink(localPath(key)).catch(() => undefined);
  }));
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
